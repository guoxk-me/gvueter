---
name: add-ai-tool
description: >-
  Guides adding or updating a read-only or write AI Assistant / WebMCP tool in
  gvueter (full edition) with domain Zod contracts, expose registration, real
  API previews, approvalId execution, and fullstack AI verification. Use when
  exposing new page or domain capabilities to the AI Assistant or WebMCP.
---

# 新增 AI 助手 / WebMCP 工具（Gvueter 完整版）

## Prerequisites

- 确认目标操作已有规范的领域 API 与 Zod 契约（`src/api/<domain>/contracts.ts`），且后端已存在对应权限与数据范围校验。
- 参考既有实现：[src/features/agent-tools/install.ts](../../../src/features/agent-tools/install.ts)、[domain-tools.ts](../../../src/features/agent-tools/domain-tools.ts)、[write-tools.ts](../../../src/features/agent-tools/write-tools.ts) 及 [use-webmcp-tool.ts](../../../src/composables/webmcp/use-webmcp-tool.ts)。

## Steps

1. **先补齐领域 API Zod 契约**：确保工具输入、预览数据与业务写入均基于领域 API 与 Zod Schema，不绕过 API 层直接发裸请求。
2. **选择注册位置**：
   - 全局/跨页领域工具：注册在 `src/features/agent-tools/`（由 [src/composables/agent-tools/registry.ts](../../../src/composables/agent-tools/registry.ts) 在宿主或助手首次打开时按需加载，不拖累首屏预算）。
   - 当前页面专属工具：在页面中使用 `useWebMcpTool`，确保切换账号、锁屏或离开活动标签页时自动撤销。
3. **通过 `expose` 声明元信息与安全属性**：
   - 明确声明所属页面、所需权限（与前端路由/按钮及后端 `@RequirePermission` 一致）、Zod 输入 Schema 与风险等级。
   - **只读工具**：确保幂等、无副作用，按组并发执行（每组上限 4 个）。
   - **写入工具**：必须声明 `risk: 'write'` 与 `channels: ['assistant']`，实现基于**真实接口**的预览摘要，并经 [src/features/ai/tool-execution.ts](../../../src/features/ai/tool-execution.ts) 收集用户确认后携带 `approvalId` 与派生的 UUID v4 操作编号顺序调用业务接口。
4. **筛选输出与文案**：
   - 按不可信数据原则裁剪工具返回值，只返回模型完成任务必需的最小字段，不回传密钥、令牌或无关隐私列。
   - 同步更新工具展示标签与双语文案（[src/features/ai/tool-labels.ts](../../../src/features/ai/tool-labels.ts)、`zh-CN.ts`、`en-US.ts`）。

## Verification Gate

1. `vp run verify && vp run test` 通过（包含依赖边界与双语键校验）。
2. `vp run build && vp run check:production` 通过（确保未把 AI/工具重模块静态拉入 Login/Home 首屏预算）。
3. 本地有同级 `../gnester-lite` 与 PostgreSQL 时，运行真实全栈 AI 联调（本机模拟模型，无需厂商密钥）：
   ```sh
   FULLSTACK_AI=1 pnpm run test:e2e:fullstack
   ```

## Common Pitfalls

- 在写入工具中省略真实接口预览或绕过 `approvalId` 直接提交写请求。
- 把工具逻辑静态导入到 `App.vue` 或首屏布局，导致突破 Home ≤ 400 KiB 预算。
- 把前端环境变量误用作模型 API Key 载体（密钥只能由 `gnester-lite` 服务端读取）。
