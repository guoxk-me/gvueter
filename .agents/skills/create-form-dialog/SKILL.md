---
name: create-form-dialog
description: >-
  Guides implementing create/edit SchemaForm dialogs and drawers in gvueter
  (full edition) with open/snapshot separation, close-animation preservation,
  async Button submission locks, upload controls, drafts, pickers, and
  DiscardDialog handling. Use when creating or updating modal/drawer forms or
  confirmation dialogs.
---

# 构建表单弹窗与异步确认（Gvueter 完整版）

## Prerequisites

- 已在 `src/api/<domain>/contracts.ts` 声明提交与详情 Zod 契约。
- 复用 [SchemaForm](../../../src/components/form/SchemaForm.vue)、[FormDialog](../../../src/components/form/FormDialog.vue)、[FormDrawer](../../../src/components/form/FormDrawer.vue)、[DiscardDialog](../../../src/components/modal/DiscardDialog.vue) 及 `src/features/pickers/`。

## Steps

1. **分离 `open` 状态与数据快照**：
   - 分别维护弹窗 `open` 状态与记录快照；编辑打开时克隆行对象，禁止直接修改表格行引用。
   - **关闭动画结束前严禁清空或卸载内容**：不要在 `DialogContent` / `AlertDialogContent` 上对数据快照使用 `v-if`，等关闭动画完成后再清理快照。
2. **字段控件、选择器、上传与草稿**：
   - 表单控件统一走 `SchemaForm` 或 `src/components/ui` 中的 shadcn-vue 组件；下拉用 `Select` / `Combobox`，**禁用 `NativeSelect` 与原生 HTML 控件**。
   - 选择用户/角色/部门/文件优先复用 `src/features/pickers/`；文件上传使用 `control: 'upload'` 并传递 `{ signal, onProgress }`，上传中或存在失败项时禁止提交。
   - 复杂表单按需使用 `save-shortcut`（Ctrl+S / ⌘S）与 `draft`（显式列出允许暂存字段，每个编辑器使用固定账号+页面+记录标识，切换记录时通过 Vue `key` 重建编辑器）。
3. **异步提交与确认弹窗规范**：
   - 提交期间展示加载态、禁用重复点击并拦截关闭；失败时保留输入并展示接口错误。
   - **异步确认弹窗使用 `Button`**（不可用 `AlertDialogAction`，后者点击即自动关闭，仅限同步确认）。
   - 存在未保存修改时配合 `DiscardDialog` 拦截误关。
4. **写后缓存失效与双语**：
   - 成功后按当前身份上下文精准失效领域查询键，并同步维护 `zh-CN.ts` 与 `en-US.ts` 文案。

## Verification Gate

- `vp run verify && vp run test` 通过。
- 核实：新增/编辑切换不串值、关闭动画不闪塌、并发防重有效、失败保留输入。

## Common Pitfalls

- 切换编辑记录未更换 `key`，导致 `draft` 草稿或旧校验状态污染新记录。
- 在异步删除确认里误用 `AlertDialogAction` 导致请求未完即关闭弹窗。
- 上传失败未清理或未阻塞提交按钮导致提交不完整附件数据。
