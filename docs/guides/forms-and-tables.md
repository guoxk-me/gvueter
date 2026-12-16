# 表单与表格

以联系人页为例，先在领域 API 中定义 Zod 契约，再配置字段、列表列和提交回调。字段路径对应表单模型。选择控件复用已有 Select 或可搜索的 Combobox。新增与编辑分别初始化模型，避免修改表格中仍在展示的行对象。[联系人页](../../src/pages/system/contacts/ContactsPage.vue) · [表单契约](../contracts/form.md)

`SchemaForm` 负责字段渲染与校验。对话框和侧边抽屉分别使用 `FormDialog` 和 `FormDrawer`。打开时复制记录，提交期间禁用重复操作，关闭动画结束后再清理快照。提交失败时保留输入并展示接口错误。[表单组件](../../src/components/form/)

## 服务端列表

给 DataTable 提供分页请求，提交筛选后将页码恢复为第一页。查询键包含账号上下文与查询参数。请求失败时显示重试入口，成功但没有记录时展示空状态。[联系人查询](../../src/pages/system/contacts/queries.ts)

需要分享筛选条件时使用 `useTableUrlSync`。在 `fields` 中列出可写入 URL 的字段及编解码器，在 `sortableFields` 中声明可排序列。默认使用 replace 更新地址，多个表格可分别设置 prefix。[URL 同步](../../src/components/table/use-table-url-sync.ts)

## 导入、导出与写入恢复

用户和字典导入先校验输入并检查预览，再确认写入。导出列通过表格配置指定可读值，检查选中范围与当前分页，避免把单页误作整个查询结果。[导入接口](../../src/api/imports/) · [表格契约](../contracts/data-table.md)

公告发布和文件上传使用操作编号及内容指纹。响应丢失时保留待确认操作，由相同账号复用编号并查询结果。新增写入场景需先确认后端支持对应回执，再接入恢复流程。[写入确认](../../src/query/confirmed-write.ts)

## 列展示与批量重试

在列配置中使用 \`type: 'image'\` 展示固定尺寸的缩略图。公开图片可直接读取 URL，私有图片通过 \`loadImage\` 调用业务接口并返回图片 Blob。将第二个参数 \`signal\` 传给请求，以便滚出可视区域或离开标签页时取消读取。使用 \`imageAlt\` 提供可读名称。

\`\`\`ts
const columns: DataTableColumn<Account>[] = [
  { id: 'avatar', title: '头像', field: 'avatarUrl', type: 'image', imageAlt: (row) => row.name },
  { id: 'email', title: '邮箱', field: 'email', copyable: true },
  {
    id: 'status',
    title: '状态',
    type: 'status',
    read: (row) => (row.enabled ? '启用' : '停用'),
    statusVariant: (row) => (row.enabled ? 'default' : 'secondary'),
  },
];
\`\`\`

通过表格实例的 \`getRequest()\` 取得已提交的查询快照，包含筛选、排序、分页和上下文，不包含未提交的输入。使用 `await goToPage(page)` 等待目标页读取。返回的 `status` 为 `success`、`failed` 或 `superseded`。无效页码、当前页或暂停查询时返回 `not-executed`，保留未提交的搜索草稿。

批量操作的 \`execute(ids)\` 全部成功时可继续返回空值。部分成功时返回 \`{ failures: [{ id, message }] }\`，每条失败记录的 ID 必须与提交时的类型和值一致且不能重复。表格取消成功项的勾选，显示失败原因，重试仅提交仍被选中且符合条件的失败项。业务层负责刷新受影响的查询。请求结果不确定时先核实写入状态，避免重复执行。

## 快捷保存与上传

独立的 \`SchemaForm\` 可通过 \`save-shortcut\` 启用 Ctrl+S 或 ⌘S。编辑弹窗和抽屉已启用。焦点位于当前表单内时，快捷键沿用保存按钮的校验和提交锁。

上传字段使用 \`control: 'upload'\`，初始值为文件数组。用 \`props.upload(file, { signal, onProgress })\` 对接业务上传接口，按 0 到 100 上报进度，成功后返回 \`UploadedFileItem\`。图片可设置 \`listType: 'picture'\` 并在返回值中提供 \`url\`。上传中或失败待处理时禁止提交，可取消、重试或移除。设置 \`compact: true\` 可收起拖放区，独立使用 \`FileUploadTrigger\` 时可传入 \`loading\` 和 \`progress\`。

## 项目列表中的高级交互

[项目列表](../../src/pages/components/tables/BasicTablePage.vue) 演示以下四种可选能力。

- 给 DataTable 传入 `preset-schema` 后，筛选方案可命名、保存、套用和删除。传入只声明可保存字段的 Zod 对象，读写都经过校验。仅保存已经查询的条件，套用时其他字段回到默认值。方案按账号和 tableId 保存在本机浏览器中，请为不同业务范围分配独立的 tableId。
- `select-across-pages` 只适用于分页平表，默认关闭。开启后，表头仍然只控制本页。批量操作、选中导出会使用跨页勾选的记录。每次返回一页都根据最新列表重新检查该页选择。具体约束见[表格契约](../contracts/data-table.md)。
- `TableInlineEdit` 可放进任意文本列插槽。按 Enter 保存，按 Esc 取消。传入 `save(next, original)` 负责校验与写入，失败时保留输入并显示原因。项目负责人修改沿用示例的 sessionStorage，按账号和当前浏览器标签隔离。
- 在单元格插槽中调用 `openRecord()` 打开 `#record-detail="{ row }"`。详情按当前查询条件浏览相邻记录，越过页边界时按需读取下一页或上一页，不移动底层表格。关闭弹窗取消未完成的读取。

## 表单草稿、步骤和冲突

[表单示例](../../src/pages/components/forms/FormsPage.vue) 通过 `draft` 显式指定可在 localStorage 暂存的字段。每个编辑器实例使用固定的账号、页面和记录标识。切换记录时用 Vue 的 key 重建编辑器。

```vue
<SchemaForm
  :key="JSON.stringify([accountId, recordId])"
  :draft="{ accountId, page: 'project', recordId, fields: ['name', 'description'] }"
  :initial-values="initialValues"
  :fields="fields"
  :submit="save"
/>
```

进入页面时可恢复或删除已有草稿。恢复后仍需校验和提交，成功保存或重置时清除草稿。仅选择可持久化的非敏感字段，密码、PIN、上传、富文本和动态行控件会被排除。草稿按浏览器保存，同一账号在该设备再次登录时仍可恢复。

[预约示例](../../src/pages/components/forms/BookingWizard.vue) 用 `FormWizard` 的 `steps` 声明每一步的标题和字段名。中间步骤只校验当前步，最后一步校验整份表单，业务提交函数只在最后一步运行。使用 `#summary` 展示复核信息，`#complete` 显示提交结果并提供重新开始入口。

给 FormDrawer 或 FormDialog 加上 `check-for-changes`，进入编辑模式后会在保存前重新调用 `load(context)`，比较可编辑字段与打开时的快照。[用户编辑](../../src/pages/system/users/UserEditDrawer.vue) 已接入。内容变化或服务端明确返回 HTTP 412、EDIT_CONFLICT 时保留输入，确认放弃后才载入最新内容。读取和写入之间仍可能发生并发更新，需要原子保护的业务应由服务端校验版本。

## 业务选择器与资源管理

`src/features/pickers` 提供 `UserPicker`、`RolePicker`、`DepartmentPicker` 和 `FilePicker`，各自按现有页面权限展示。单选返回字符串 ID 或 `null`，多选传入 `multiple` 并绑定 ID 数组。`disabled-ids` 可禁止选择指定记录。跨页选择在确认后一次写回，取消会丢弃本次选择。文件上传会立即保存，取消选择时保留已上传的文件。

```vue
<script setup lang="ts">
import { ref } from 'vue';
import FilePicker from '@/features/pickers/FilePicker.vue';
import type { PickerModel } from '@/features/pickers/types';

const coverId = ref<PickerModel>(null);
</script>

<template>
  <FilePicker v-model="coverId" accept="image/*" />
</template>
```

`accept` 可填写一种 MIME 类型或类型前缀，例如 `image/*`。文件仍需通过服务端上传策略。接入其他业务时给 `RecordPicker` 传入 `PickerSource`，用唯一的 `key` 区分数据源，`load` 按关键词分页，`resolve` 按 ID 回显。两者都要把取消信号传给请求，并在服务端校验读取范围。

系统管理的资源管理页支持列表和网格。音视频按需下载原文件后交给浏览器解码。引用统计目前覆盖使用本地文件地址的用户头像和站点 Logo。新增业务字段使用文件前，请同步扩展后端引用查询和删除保护。

在任务中心可导出当前可见资源的 JSON 清单，查看进度、取消待执行或执行中的任务、重试失败任务和下载结果。真实模式需先在配套 `gnester-lite` 应用 `1765000000000-ResourceTasks` 迁移。Mock 模式仅模拟执行过程。

## 变更对比与版本历史

在「复杂表单」中修改方案标题或项目成员后保存，再次保存时，可以选取初始方案或任一保留的旧版本与最新提交对比。示例仅在当前标签页内保留最近 10 个快照，刷新后清空。

[VersionHistory](../../src/components/history/VersionHistory.vue) 接收按时间倒序排列的 `versions`。每条记录包含唯一 `id`、可读的 `label` 和用于展示的 JSON 字段 `fields`。第一条记录作为当前版本，切换历史记录只改变对比基准。用 `labels` 提供字段名称，单独比较两份数据时可直接使用 `ChangeDiff`。`TextDiff` 按行显示增删，长文超出计算上限时展示完整的前后文本。组件按纯文本渲染，不执行富文本内容。

在「审计日志」中展开同一对象较新的一条成功记录，查看当前页内可比较的历史操作。筛选、翻页会改变可用记录。[审计适配逻辑](../../src/features/audit/audit-history.ts) 限定用户、角色和部门的可比较字段。`partial` 模式只比较双方都记录的字段，避免把缺失字段误判为删除。接入其他业务时先限定当前账号允许查看的字段，再传入组件。版本恢复需相应业务另行实现。

## 可组合工作台

首页「自定义工作台」可调整趋势、未读通知、快捷入口、登录设备、资源用量、最近操作及账号信息的显示。当前浏览器按账号保存隐藏项，恢复默认后显示该账号有权访问的模块。

[工作台组件](../../src/components/workspace/) 由页面传入数据。`StatCard` 展示指标，`TrendCard` 组合趋势和分布图，`QuickActions` 接收经过权限过滤的入口。`WorkspaceCard` 提供加载、失败、重试以及操作区域，可组合 `TodoList`、`RecentActivity` 或 `ResourceUsage`。例如首页将待读通知作为待办，点击可直达通知详情。

新增模块时在 [HomePage](../../src/pages/home/HomePage.vue) 注册可见项和双语名称。查询键应包含登录上下文，按权限和可见状态启用请求。把需要手动刷新的查询键加入 `refreshDashboard`，单个卡片的重试事件仅重取该项。

在 `DataTable` 的单元格中使用 `TableInlineEdit` 时，传入稳定的 `draft-key`，例如 `'owner:' + row.id`。翻页后返回可继续编辑，保存成功或取消后清除草稿。草稿仅保留在当前表格实例，切换账号或查询上下文后清除。
