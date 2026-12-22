---
name: create-data-table
description: >-
  Guides implementing or modifying a server-paginated DataTable view in gvueter
  (full edition) with filters, URL sync, saved filter presets, inline edit,
  record detail browsing, TableExport, and batch retry. Use when building a list
  page or updating columns, filters, sorting, export, or batch operations.
---

# 构建与扩展数据列表（Gvueter 完整版）

## Prerequisites

- 领域 API 与 Zod 契约已按 [integrate-api](../integrate-api/SKILL.md) 就绪。
- 复用 [PageContainer](../../../src/components/layout/PageContainer.vue)（`layout="table"`）与 [DataTable](../../../src/components/table/DataTable.vue)。

## Steps

1. **查询与分页协调**：
   - 在页面私有 `queries.ts` 中通过领域 API 定义列表查询，查询键携带 `useQueryRuntime().identity.value?.context ?? ''` 与完整筛选/排序/分页参数。
   - **提交筛选条件后恢复第 1 页**；需要查询快照或程序化翻页时使用 `getRequest()` 与 `await goToPage(page)`。
2. **列配置、字典与公共格式化**：
   - 日期、字节、User-Agent、首字母统一从 [src/utils/index.ts](../../../src/utils/index.ts) 引用；字典状态标签复用 [DictBadge.vue](../../../src/features/dicts/DictBadge.vue)。
   - 私有图片列通过 `loadImage(row, { signal })` 传递 `AbortSignal` 并设置 `imageAlt`。
3. **按需启用高级交互**：
   - 分享筛选条件：接入 [useTableUrlSync](../../../src/components/table/use-table-url-sync.ts)（显式声明 `fields`、`sortableFields`，多表配 `prefix`）。
   - 筛选方案保存：传入仅含可保存字段的 Zod `preset-schema` 并为不同业务分配独立 `tableId`。
   - 跨页勾选：`select-across-pages` 仅用于分页平表；表头仍只控制当前页。
   - 行内编辑与相邻详情：使用 `TableInlineEdit`（Enter 保存 / Esc 取消，失败保留输入）与 `openRecord()` + `#record-detail="{ row }"`（关闭时取消未完成读取）。
4. **同步核对导出与批量操作**：
   - 改动展示列或筛选逻辑时，同步检查 [TableExport.vue](../../../src/components/table/TableExport.vue) 导出映射与当前页/选中/全部三种导出范围。
   - 批量操作部分成功返回 `{ failures: [{ id, message }] }`（ID 类型值一致且无重复），业务层负责刷新受影响查询。
5. **状态反馈与双语**：
   - 明确区分空状态与请求失败（带 `role="alert"` 的错误提示 + 防重点击重试按钮），并同步维护 `zh-CN.ts` 与 `en-US.ts`。

## Verification Gate

- `vp run verify && vp run test` 通过。
- 交互核查：筛选重置第 1 页、错误重试态、列改动后的导出对齐、以及启用的 URL 同步/预设/行内编辑边界。

## Common Pitfalls

- 多个表格共用同一个 `tableId`，导致筛选方案互相覆盖。
- 改动列表列展示或字典标签却忘了更新导出映射。
- 在树形表上误开 `select-across-pages`。
