# Gvueter（完整版）完整功能开发流程

仅在**完整开发模式**（新增完整业务模块、复杂管理页面或跨前后端能力）下按此流程推进；纯前端任务跳过后端阶段。

```text
阶段 1 需求与能力选型 ─► 阶段 2 API 契约与权限设计 ─► 阶段 3 骨架生成或目录搭建
  ─► 阶段 4 页面/列表/表单实现 ─► 阶段 5 菜单/权限/双语/AI 集成 ─► 阶段 6 门禁与预算验收
```

## 阶段 1：需求与能力选型

- **必读**：`AGENTS.md`、[capabilities.md](capabilities.md)。
- 明确字段清单、筛选项、是否需要筛选预设/导出/行内编辑/Pickers/字典/数据范围/AI 工具，优先复用已有能力。

## 阶段 2：API 契约与权限设计

- 如联动 `../gnester-lite`，先核对后端路由、DTO、数据范围与 `openapi.json`。
- 设计 `src/api/<domain>/contracts.ts`（Zod）与 `index.ts`（HTTP 函数与带 `identity.context` 的查询键）。

## 阶段 3：骨架生成或目录搭建

- 新业务 CRUD 优先走 [new-crud-module](../../new-crud-module/SKILL.md)（**先 `--dry-run` 预览**）。
- 已有模块扩页就近放在 `src/pages/<group>/<resource>/`，跨页面业务才提炼至 `src/features/<domain>/`。

## 阶段 4：页面、列表与表单实现

- 列表遵循 [create-data-table](../../create-data-table/SKILL.md)，表单弹窗遵循 [create-form-dialog](../../create-form-dialog/SKILL.md)，API 接入遵循 [integrate-api](../../integrate-api/SKILL.md)。
- 补齐加载态、空态与 `role="alert"` 错误重试态。

## 阶段 5：菜单、权限、双语与 AI 集成

- 更新 `src/router/routes.ts`、`src/router/menu-groups.json`、`src/router/page-meta.ts` 及 `Can.vue` 按钮权限。
- 同步更新 `src/locales/zh-CN.ts` 与 `src/locales/en-US.ts`（含新分组 `nav.groups.<group>`）。
- 如需接入 AI 助手或 WebMCP 工具，遵循 [add-ai-tool](../../add-ai-tool/SKILL.md)。

## 阶段 6：门禁与预算验收

- 依次运行：`vp run verify && vp run test`；涉及构建/体积或 Mock 改动时补跑 `vp run build && vp run check:production`（270/400/28 KiB）；涉及接口改动时运行 `pnpm run check:contract -- --strict` 并核对字段级 Zod 契约。
- 真实联调使用 `VITE_API_MODE=real vp run dev`，如实说明已验证与未验证项。
