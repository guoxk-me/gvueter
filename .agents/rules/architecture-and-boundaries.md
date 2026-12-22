---
description: Rules for directory layering, dependency-cruiser boundaries, strict pnpm catalog, full-edition bundle budgets, and mock/demo production isolation in gvueter.
---

# 架构、依赖边界与完整版预算

## 目录分层与依赖方向

| 目录                                       | 职责                                                                                                                                       | 边界约束（由 `dependency-cruiser.config.mjs` 强制校验）       |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| `src/components/ui/`                       | shadcn-vue 基础源码                                                                                                                        | 不依赖更高层 `components/*` 或业务层                          |
| `src/components/`                          | 业务无关公共能力（`chart`/`descriptions`/`error`/`form`/`history`/`layout`/`media`/`modal`/`preferences`/`table`/`watermark`/`workspace`） | 不依赖 `api`/`pages`/`layouts`/`router`/`auth`/`features`     |
| `src/features/`                            | 跨页面业务能力（`agent-tools`/`ai`/`audit`/`auth`/`dicts`/`notifications`/`pickers`/`sessions`）                                           | 不依赖 `pages`/`layouts`；不同 feature 间禁止私有互引         |
| `src/pages/`                               | 路由页面与页面私有实现（`about`/`auth`/`components`/`examples`/`home`/`notifications`/`profile`/`system`）                                 | 页面私有文件禁止跨页面引用                                    |
| `src/api/`                                 | 领域 Zod 契约、HTTP 函数与查询键                                                                                                           | 仅依赖 `api`/`http`/`types`，不依赖 UI 或 Query               |
| `src/http/`、`src/query/`、`src/auth/`     | 传输层、查询运行时与认证权限                                                                                                               | `http` 不依赖路由/页面/组件/认证                              |
| `src/utils/`、`src/types/`、`src/locales/` | 纯函数、纯类型、双语字典                                                                                                                   | `utils` 仅依赖 `utils`/`types`；`types` 与 `locales` 各自纯净 |

## 依赖管理与生产预算

- 所有直接依赖（`dependencies` / `devDependencies`）版本统一维护在 [pnpm-workspace.yaml](../../pnpm-workspace.yaml) 默认 `catalog`，[package.json](../../package.json) 仅使用 `catalog:` 引用，保持 `catalogMode: strict`，通过 pnpm `12.25.1` 更新锁文件。
- **生产产物隔离**：Mock、演示夹具与 `virtual:msw` 严禁进入生产构建（仅 `src/mocks/browser.ts` 允许引用 `virtual:msw`），由 [scripts/check-production.mjs](../../scripts/check-production.mjs) 校验。
- **完整版首屏体积预算**（由 [scripts/check-bundle-budget.mjs](../../scripts/check-bundle-budget.mjs) 校验）：
  - Login 页 gzip：**JS ≤ 270 KiB，CSS ≤ 28 KiB**；
  - Home 页 gzip：**JS ≤ 400 KiB，CSS ≤ 28 KiB**。
- 重型能力（图表、富文本、Excel、演示页）保持路由/按需拆分，避免拖垮首屏预算。

## 验证方式

- 依赖方向：`vp run check:boundaries`
- 生产隔离与预算：`vp run build && vp run check:production`
- 深度契约：[docs/contracts/architecture.md](../../docs/contracts/architecture.md) · [docs/guides/bundle-size.md](../../docs/guides/bundle-size.md)
