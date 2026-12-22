# Gvueter

> 完整版 Vue 3 + TypeScript + Vite+ + Tailwind CSS 4 + shadcn-vue + TanStack Query/Table/Form + AI/WebMCP 管理后台模板（配套 `gnester-lite`）。
> 本文件与 `.agents/` 面向**业务项目开发**；模板自身维护规范见 [docs/template-maintenance.md](docs/template-maintenance.md)。

## 不可违背红线

1. **显式导入与组件规范**：所有 Vue API 与组件均显式导入（无自动导入插件）；UI 控件统一使用 `src/components/ui` 中的 shadcn-vue 组件，禁用原生 HTML 控件与 `NativeSelect`（下拉用 `Select` 或 `Combobox`）。
2. **依赖与目录边界**：直接依赖版本统一维护在 `pnpm-workspace.yaml` 默认 `catalog`，`package.json` 仅写 `catalog:`，保持 `catalogMode: strict`；共享层不得依赖 `features/` 或 `pages/`，调整依赖后必过 `vp run check:boundaries`。
3. **弹窗、数据与双语**：弹窗分离 `open` 状态与数据快照（关闭动画结束前不卸载）；异步确认用 `Button` 加载防重；缓存键必带 `useQueryRuntime().identity.value?.context ?? ''`；`zh-CN` 与 `en-US` 同步维护。
4. **生产隔离与完整版首屏预算**：Mock 与演示夹具严禁进入生产产物，严格遵守构建预算 **Login JS ≤ 270 KiB、Home JS ≤ 400 KiB、CSS ≤ 28 KiB**（`vp run build && vp run check:production`）。
5. **AI 工具安全边界**：写操作工具必须声明 `risk: 'write'`、`channels: ['assistant']`、基于真实 API 的预览与 `approvalId` 审批；严禁在前端环境变量存放模型密钥。
6. **生成器默认行为**：本仓 `pnpm run gen:module` **默认直接写入文件**，预览前必须显式加 `--dry-run`。

## 先读后写（任务路由）

修改代码前，按任务类型先读取对应 `.agents/rules/` 文件（不依赖工具自动加载）：

| 当前任务                                       | 必须先阅读                                                                                                                                     |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 任何代码新增、修改或重构                       | [.agents/rules/coding-standards.md](.agents/rules/coding-standards.md)、[.agents/rules/feature-delivery.md](.agents/rules/feature-delivery.md) |
| 调整目录分层、公共组件、依赖或首屏体积         | [.agents/rules/architecture-and-boundaries.md](.agents/rules/architecture-and-boundaries.md)                                                   |
| 开发页面、表格、表单、图表、弹窗或错误反馈     | [.agents/rules/components-and-ui.md](.agents/rules/components-and-ui.md)                                                                       |
| 接入接口、Zod 契约、查询缓存、权限、菜单或双语 | [.agents/rules/api-and-query.md](.agents/rules/api-and-query.md)                                                                               |
| 新增或调整 AI 助手工具、WebMCP 或审批流        | [.agents/rules/ai-tools.md](.agents/rules/ai-tools.md)                                                                                         |
| 编写单测、E2E 或执行交付验收                   | [.agents/rules/testing.md](.agents/rules/testing.md)                                                                                           |

## Skills（`.agents/skills/`）

| Skill                                                                  | 触发场景                                                          |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------- |
| [feature-dev-assistant](.agents/skills/feature-dev-assistant/SKILL.md) | 统筹分析/日常增量/完整业务开发、查阅公共能力速查表与收尾 DoD 反查 |
| [new-crud-module](.agents/skills/new-crud-module/SKILL.md)             | 通过 `gen:module` 新增完整版业务模块（支持联动后端与数据范围）    |
| [create-data-table](.agents/skills/create-data-table/SKILL.md)         | 实现服务端分页列表、筛选预设、行内编辑、导出与批量操作            |
| [create-form-dialog](.agents/skills/create-form-dialog/SKILL.md)       | 实现 `SchemaForm` 表单弹窗/抽屉、草稿、上传、快照与异步确认       |
| [integrate-api](.agents/skills/integrate-api/SKILL.md)                 | 新增领域 API Zod 契约、身份隔离查询、写入回执恢复与契约核对       |
| [add-ai-tool](.agents/skills/add-ai-tool/SKILL.md)                     | 新增或调整 AI 助手 / WebMCP 只读或写入工具                        |

## 核心验证命令

- 快速校验（类型 + Oxlint + Oxfmt + 边界 + 契约）：`vp run verify`
- 单元测试与脚本测试：`vp run test`
- 生产隔离与完整版预算：`vp run build && vp run check:production`
- 严格后端路由契约检查：`pnpm run check:contract -- --strict`（仅核对方法与路径，字段变更须另核 Zod）

## 延伸阅读

- 开发文档总入口：[docs/README.md](docs/README.md) · 二开指南：[docs/guides/getting-started.md](docs/guides/getting-started.md)
- 贡献与提交规范：[CONTRIBUTING.md](CONTRIBUTING.md) · 模板维护：[docs/template-maintenance.md](docs/template-maintenance.md)
