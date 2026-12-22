---
name: new-crud-module
description: >-
  Scaffolds a new CRUD business module in gvueter (full edition) using pnpm run
  gen:module (writes by default; always preview with --dry-run first), including
  optional paired gnester-lite backend wiring and data scope. Use when creating
  a brand-new admin resource module in gvueter.
---

# 新增 CRUD 业务模块（Gvueter 完整版）

## Prerequisites

- 确定参数：`--name`（kebab-case，如 `projects`）、`--label`（中文标题）、`--group`（如 `system` 或自定义分组）、`--subject`（单数 PascalCase 权限主体，如 `Project`）、`--fields`（如 `'code:string:required,name:string:required,budget:number,enabled:boolean'`）。
- **默认行为警告**：`scripts/gen-module.mjs` **默认直接落盘写入**，必须先带 `--dry-run` 预览再正式执行。
- 联动 `../gnester-lite` 时确认两仓已安装依赖，同一模块只走前端联合生成，不再单独跑后端 `pnpm gen:module`。若基于新项目开发且不需要内置演示页，可先用 `pnpm run clean:demo -- --dry-run` 预演清理。

## Steps

1. **先预演（必做）**：按需组合参数（`--with-backend`、`--apply-backend-wiring`、`--with-data-scope`、`--crud-permissions`、`--with-test`、`--mock`）：
   ```sh
   pnpm run gen:module -- \
     --name <kebab-name> \
     --label <中文名> \
     --group <group> \
     --subject <PascalSubject> \
     --fields '<field:type[:required],...>' \
     --with-backend --apply-backend-wiring --with-test --dry-run
   ```
   - 需行级权限时首次生成即加 `--with-data-scope`（须与 `--with-backend` 同用）。
2. **确认预演输出后移除 `--dry-run` 正式写入**。
3. **补齐菜单分组与双语文案**：如使用了新 `--group`，在 [src/locales/zh-CN.ts](../../../src/locales/zh-CN.ts) 和 [src/locales/en-US.ts](../../../src/locales/en-US.ts) 补齐 `nav.groups.<group>`，按需调整 [src/router/menu-groups.json](../../../src/router/menu-groups.json) 层级及 [src/router/page-meta.ts](../../../src/router/page-meta.ts) 元数据。
4. **按业务需求完善页面与 API**：复用 `Pickers`、`DictBadge`、`DataTable` 与 `SchemaForm` 补齐真实业务展示、筛选、表单与导出逻辑。
5. **联动后端时完成迁移与 OpenAPI 同步**：
   - 在 `../gnester-lite` 审阅生成的建表迁移并跑 `pnpm check && pnpm run openapi:export && pnpm run openapi:check`；
   - 真实联调时执行后端 `pnpm migration:run`、给测试角色授权，再以 `VITE_API_MODE=real vp run dev` 验收 CRUD 与权限边界（403 / 越界 404）。

## Verification Gate

1. `vp run verify && vp run test` 通过（包含依赖边界与双语递归键校验）。
2. `vp run build && vp run check:production` 通过（Login ≤ 270 / Home ≤ 400 / CSS ≤ 28 KiB 且零 Mock/Demo 泄漏）。
3. 联动后端时执行 `pnpm run check:contract -- --strict` 并核对字段级 Zod 契约一致性。

## Common Pitfalls

- 忘记先加 `--dry-run` 直接覆写文件；或对已手改模块误用 `--force` 覆盖业务修改。
- 误传 Lite 专有参数 `--with-ai`（完整版 `gen-module.mjs` 不支持该参数，完整版 AI 工具请使用 [add-ai-tool](../add-ai-tool/SKILL.md)）。
- 仅在 Mock 模式检查新生成模块——生成模块默认对接真实 API，Mock 模式只含内置样例处理器（除非加 `--mock`）。
