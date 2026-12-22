---
description: Rules for AI Assistant and WebMCP tool registration, risk levels, real-API previews, approval flows, and output sanitization in gvueter.
---

# AI 助手与 WebMCP 规范

## 架构与注册入口

- 工具注册表 [src/composables/agent-tools/registry.ts](../../src/composables/agent-tools/registry.ts) 由 WebMCP 宿主或助手首次打开时按需加载；通用工具集中在 [src/features/agent-tools/install.ts](../../src/features/agent-tools/install.ts)（含 `domain-tools.ts`、`shell-tools.ts`、`write-tools.ts`）。
- 页面级工具使用 [use-webmcp-tool.ts](../../src/composables/webmcp/use-webmcp-tool.ts) 的 `useWebMcpTool`，切换账号、锁屏或离开活动标签页时自动撤销旧回调。

## 必须遵守

- **先契约后暴露**：新增工具必须先在领域 API（`src/api/<domain>/contracts.ts`）声明 Zod 契约，再通过 `expose` 明确声明所属页面、权限、Zod 输入和风险等级。
- **只读与写入分级**：
  - 只读工具按组并发执行，每组最多 4 个；
  - 写入工具必须声明 `risk: 'write'` 与 `channels: ['assistant']`，并提供基于**真实接口**的预览摘要；
  - 写入执行必须携带 `approvalId`，经 [src/features/ai/tool-execution.ts](../../src/features/ai/tool-execution.ts) 在浏览器收集用户确认后按顺序调用真实业务 API（实际权限与数据范围仍由后端接口强制校验）。
- **不可信输出与密钥安全**：工具输出一律按不可信数据处理并做字段筛选，不把原始敏感字段全量喂给模型；**严禁把模型 API Key 写入前端环境变量**。
- **恢复与历史隔离**：中断恢复依据任务和调用编号派生一致的 UUID v4 操作编号，复用业务回执；历史任务引用必须生成新任务与新操作编号，旧确认绝不授权新任务。

## 验证方式

- 单测与契约验证：`vp run verify && vp run test`
- 真实全栈 AI 联调（本地模拟模型，无需厂商密钥）：`FULLSTACK_AI=1 pnpm run test:e2e:fullstack`
- 深度设计：[docs/contracts/architecture.md](../../docs/contracts/architecture.md) · [docs/guides/getting-started.md](../../docs/guides/getting-started.md)
