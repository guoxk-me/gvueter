---
description: Rules for shadcn-vue controls, PageContainer, full-edition DataTable/SchemaForm/Pickers/Charts, dialog snapshot lifecycle, and error feedback in gvueter.
---

# 组件、表格表单与交互规范

## UI 控件与公共能力复用

- 所有 UI 控件统一使用 `src/components/ui` 中的 shadcn-vue 组件，禁止用原生 HTML 控件替代业务组件。
- 下拉选择统一使用 shadcn-vue `Select`（或支持搜索的 `Combobox`），**严禁使用 `NativeSelect` 或系统原生下拉菜单**；验收须展开下拉面板检查样式、键盘操作与移动端点击区域。
- 布局统一使用 [PageContainer](../../src/components/layout/PageContainer.vue)（`table`/`content`/`split`）；日期、字节、User-Agent、首字母展示从 [src/utils/index.ts](../../src/utils/index.ts) 引用。
- 部门/用户/角色/文件选择优先复用 `src/features/pickers/`；字典标签复用 [DictBadge.vue](../../src/features/dicts/DictBadge.vue) 与 [use-dict.ts](../../src/features/dicts/use-dict.ts)；详情展示复用 `src/components/descriptions/`；图表复用 `src/components/chart/`。

## 弹窗与异步提交生命周期

- 弹窗（`Dialog` / `AlertDialog` / `FormDialog` / `FormDrawer`）必须**分别维护 `open` 状态与数据快照**：
  - 打开编辑时克隆行数据，禁止直接修改表格中仍在展示的行对象；
  - 保留数据快照直至关闭动画完成，**禁止在 `DialogContent` 或 `AlertDialogContent` 上用数据的 `v-if` 提前卸载内容**。
- **异步确认使用 `Button`**：提交期间展示加载态、禁用重复点击并拦截关闭；`AlertDialogAction` 会自动关闭弹窗，**仅用于同步确认**。
- 存在未保存修改时配合 [DiscardDialog.vue](../../src/components/modal/DiscardDialog.vue) 拦截误关。

## 表格、表单高级交互与错误反馈

- 服务端列表使用 `DataTable`：筛选提交后恢复第 1 页；筛选 URL 同步用 `useTableUrlSync`；筛选方案保存用 `preset-schema`（分配独立 `tableId`）；跨页勾选 `select-across-pages` 仅用于分页平表；批量操作部分成功返回 `{ failures: [{ id, message }] }`；改动列时同步核对 `TableExport`。
- 表单优先使用 `SchemaForm`（支持 `save-shortcut`、上传控件 `control: 'upload'`、局部 `draft` 暂存与切换记录重建 `key`）。
- **明确区分空数据与请求失败**：查询失败必须显示带 `role="alert"` 的错误信息与防重点击重试按钮。

## 参考文档

- [docs/guides/forms-and-tables.md](../../docs/guides/forms-and-tables.md) · [docs/contracts/data-table.md](../../docs/contracts/data-table.md) · [docs/contracts/form.md](../../docs/contracts/form.md)
