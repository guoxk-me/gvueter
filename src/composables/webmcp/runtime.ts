// AI modified: page registrations remain compatible with both the native and in-app hosts.
export {
  createToolRegistry as createWebMcpRuntime,
  type ToolRegistry as WebMcpRuntime,
  type AgentToolSpec as WebMcpToolSpec,
} from '../agent-tools/registry';
