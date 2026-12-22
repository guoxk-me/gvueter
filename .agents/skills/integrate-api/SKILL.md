---
name: integrate-api
description: >-
  Guides adding or updating a domain API module in gvueter (full edition) with
  Zod contracts, identity-scoped TanStack Query keys, confirmed-write receipts,
  mock isolation, and backend OpenAPI parity checks. Use when integrating new
  backend endpoints or changing request/response schemas.
---

# 接入领域 API 与查询缓存（Gvueter 完整版）

## Prerequisites

- 确认后端接口路径、HTTP 方法、请求/响应结构与错误码（如对接 `../gnester-lite`，先查阅其最新 `openapi.json`）。
- 参考现有标准实现：[src/api/users/contracts.ts](../../../src/api/users/contracts.ts) 与 [src/api/users/index.ts](../../../src/api/users/index.ts)。

## Steps

1. **声明 Zod 契约（`src/api/<domain>/contracts.ts`）**：
   - 用 Zod 声明列表项、详情、查询与写操作 Schema，通过 `z.infer` 导出类型。
   - 保持 `src/api/` 纯净：仅依赖 `src/api/`、`src/http/`、`src/types/`，不导入组件、路由或 Query 运行时。
2. **编写传输函数与查询键工厂（`src/api/<domain>/index.ts`）**：
   - 通过 [src/api/client.ts](../../../src/api/client.ts) 发请求并用 Zod 解析响应，不自行保存 Cookie 或手拼鉴权头。
   - 查询键工厂统一接受身份上下文 `context` 作为前缀（调用方取 `useQueryRuntime().identity.value?.context ?? ''`）。
3. **在页面或 feature 中组合 Query、Mutation 与写入恢复**：
   - 写操作优先复用 [src/query/use-resource-mutation.ts](../../../src/query/use-resource-mutation.ts)，成功后按同身份前缀失效关联查询。
   - 发布、上传等需要幂等回执恢复的场景，先确认后端支持对应回执，再接入 [src/query/confirmed-write.ts](../../../src/query/confirmed-write.ts)（携带 `X-Operation-Id` 与内容指纹）。
4. **同步 Mock 与契约校验**：
   - 修改内置模板模块时同步更新 `src/mocks/` 处理器，确保 Mock 绝不进入生产构建。
   - 运行严格路由契约检查，并**显式核对变更的 DTO 字段名、必填性与类型**（`--strict` 主要核对 HTTP 方法与路径）：
     ```sh
     pnpm run check:contract -- --strict
     ```

## Verification Gate

- `vp run verify && vp run test` 通过（包含 `check:boundaries` 与 `check:contract`）。
- 涉及 Mock 或新依赖时补跑 `vp run build && vp run check:production`。

## Common Pitfalls

- 在 `src/api/` 导入 UI/Query 触发 `dependency-cruiser` 边界报错。
- 缓存失效漏带身份前缀，切换账号后残留旧数据。
- 只看 `--strict` 通过就忽略字段名或可空性变更，导致真实联调时 Zod 校验失败。
