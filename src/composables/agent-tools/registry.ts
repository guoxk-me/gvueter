import type { z } from 'zod';
import { computed, shallowReactive } from 'vue';
import type { WebMcpClient, WebMcpModelContext, WebMcpRegisteredTool } from '@/types/webmcp';
import { registerNativeTool } from '../webmcp/adapter';
import { toolError, toolSuccess, webMcpInputSchema } from '../webmcp/schema';
import { reportClientError } from '../use-error-reporter';

export interface CallContext {
  signal: AbortSignal;
  client?: WebMcpClient;
  operationId?: string;
  runId?: string;
}
export type ToolRisk = 'read' | 'ui' | 'write';
export interface AssistantTool {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  risk: ToolRisk;
  preview?: (args: unknown, signal: AbortSignal) => Promise<string>;
  execute: (args: unknown, context: CallContext) => Promise<unknown>;
}
export interface AgentToolSpec<S extends z.ZodObject> {
  name: string;
  description: string;
  inputSchema: S;
  annotations?: WebMcpRegisteredTool['annotations'];
  risk?: ToolRisk;
  channels?: readonly ('assistant' | 'webmcp')[];
  preview?(input: z.output<S>, signal: AbortSignal): Promise<string>;
  execute(input: z.output<S>, context: CallContext): unknown;
}

export function createToolRegistry(context: WebMcpModelContext | null) {
  const tools = shallowReactive(new Map<string, AssistantTool>());
  const registrations = shallowReactive(new Map<string, () => void>());
  function register<S extends z.ZodObject>(spec: AgentToolSpec<S>) {
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(spec.name)) throw new Error('Invalid tool name');
    const inputSchema = webMcpInputSchema(spec.inputSchema);
    const previous = registrations.get(spec.name);
    if (previous) {
      reportClientError('Replacing a registered tool', 'webmcp.register', spec.name);
      previous();
    }
    const controller = new AbortController();
    function dispose() {
      if (controller.signal.aborted) return;
      registrations.delete(spec.name);
      tools.delete(spec.name);
      controller.abort();
    }
    registrations.set(spec.name, dispose);
    const risk = spec.risk ?? (spec.annotations?.readOnlyHint === false ? 'ui' : 'read');
    // AI modified: bind both channels to the same revocation signal, never publish writes to WebMCP.
    if (spec.channels?.includes('assistant') !== false) {
      tools.set(spec.name, {
        name: spec.name,
        description: spec.description,
        risk,
        parameters: inputSchema,
        preview: spec.preview
          ? async (args, signal) => {
              const active = AbortSignal.any([signal, controller.signal]);
              active.throwIfAborted();
              const preview = await spec.preview!(spec.inputSchema.parse(args), active);
              active.throwIfAborted();
              return preview;
            }
          : undefined,
        async execute(args, call) {
          const signal = AbortSignal.any([call.signal, controller.signal]);
          signal.throwIfAborted();
          if (risk === 'write' && (!call.operationId || !call.runId || !spec.preview))
            throw new Error('Confirmation required');
          const output: unknown = await spec.execute(spec.inputSchema.parse(args), {
            ...call,
            signal,
          });
          signal.throwIfAborted();
          return output;
        },
      });
    }
    if (!context || risk === 'write' || spec.channels?.includes('webmcp') === false) return dispose;
    registerNativeTool(
      context,
      {
        name: spec.name,
        description: spec.description,
        inputSchema,
        annotations: spec.annotations,
        async execute(rawInput, client) {
          const signal = client?.signal
            ? AbortSignal.any([controller.signal, client.signal])
            : controller.signal;
          try {
            signal.throwIfAborted();
            const input = spec.inputSchema.safeParse(rawInput === undefined ? {} : rawInput);
            if (!input.success)
              return toolError(
                'INVALID_INPUT',
                input.error.issues
                  .map((issue) => issue.path.join('.') + ' ' + issue.message)
                  .join(', '),
              );
            const payload = await spec.execute(input.data, { signal, client });
            // AI modified: a late response must never escape after lock, sign-out or revocation.
            signal.throwIfAborted();
            return toolSuccess(payload);
          } catch (error) {
            if (controller.signal.aborted)
              return toolError('TOOL_UNREGISTERED', 'Tool is no longer available.');
            if (signal.aborted) return toolError('CANCELLED', 'Tool call was cancelled.');
            const code =
              error instanceof Error && 'code' in error && typeof error.code === 'string'
                ? error.code
                : 'TOOL_FAILED';
            return toolError(
              code,
              error instanceof Error ? error.message : 'Tool execution failed.',
            );
          }
        },
      },
      controller.signal,
      dispose,
    );
    return dispose;
  }
  return {
    register,
    available: (mode: 'read' | 'execute') =>
      [...tools.values()].filter((tool) => tool.risk !== 'write' || mode === 'execute'),
    registeredNames: computed(() => [...registrations.keys()]),
    dispose() {
      for (const dispose of registrations.values()) dispose();
    },
  };
}
export type ToolRegistry = ReturnType<typeof createToolRegistry>;
