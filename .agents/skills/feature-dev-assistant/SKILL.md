---
name: feature-dev-assistant
description: >-
  Orchestrates frontend feature development, daily incremental edits, and
  read-only code reviews in gvueter (full edition). Selects the right working
  mode, checks reusable full-edition components/features first, routes to
  specialized UI/API/CRUD/AI skills, and runs a final DoD audit. Use for any
  non-trivial page, component, API integration, AI tool, bug fix, or review in
  gvueter.
---

# Gvueter 开发小助手

## 1. 先选模式

| 模式              | 触发示例                                           | 行为                                                                                                                                                |
| ----------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| **分析/审查模式** | `/plan`、review、先分析、评估方案                  | 只读核查代码、契约、预算与 AI 安全边界，**不修改文件**                                                                                              |
| **日常增量模式**  | 加筛选项、改列表列、修弹窗 Bug、调接口、加字典展示 | 定位页面/API → 按 [feature-delivery.md](../../rules/feature-delivery.md) 查联动影响（导出/筛选方案/双语/权限/契约）→ 实施验证；**不贴完整阶段清单** |
| **完整开发模式**  | 新增完整业务模块、端到端管理页面或新 AI 工具流程   | 按 [references/pipeline.md](references/pipeline.md) 分阶段推进，纯前端任务跳过后端阶段                                                              |

## 2. 先读后写（先查公共能力，拒绝重复造轮子）

1. 先查阅 [references/capabilities.md](references/capabilities.md)，确认 `DataTable`、`SchemaForm`、`FormDialog`、`PageContainer`、`Pickers`、`DictBadge`/`useDict`、`Chart`、`Descriptions`、`TableExport`、`confirmed-write`、`agent-tools` 等既有路径，优先复用。
2. 守住完整版预算（**Login ≤ 270 / Home ≤ 400 / CSS ≤ 28 KiB**）与 Mock/Demo 生产隔离。
3. 涉及具体场景时按需切换到专项 Skill：
   - 新增 CRUD 模块：[new-crud-module](../new-crud-module/SKILL.md)
   - 构建/扩展数据列表：[create-data-table](../create-data-table/SKILL.md)
   - 构建表单弹窗/抽屉：[create-form-dialog](../create-form-dialog/SKILL.md)
   - 接入领域 API 与查询：[integrate-api](../integrate-api/SKILL.md)
   - 新增 AI 助手 / WebMCP 工具：[add-ai-tool](../add-ai-tool/SKILL.md)

## 3. 确认门边界

- **直接执行**：读取代码、复用现有组件与能力、补齐 Zod/双语/单测、运行 `vp run verify && vp run test`。
- **先确认再写入**：需求存在关键交互或规则歧义、新增直接第三方依赖、调整认证/路由守卫/权限模型或 AI 审批策略、大范围跨模块重构、联动修改后端数据库结构。

## 4. 结束前反向自查（DoD）

收尾前对照改动逐项反查，**做了左列缺右列先补齐**（如实标出“已完成 / 不适用 / 未验证”）：

- [ ] **组件与显式导入**：全部显式导入；仅用 shadcn-vue，无原生 HTML 控件或 `NativeSelect`
- [ ] **弹窗与表单**：open 与数据快照分离、关闭动画结束前不卸载、异步按钮防重锁、编辑克隆行数据
- [ ] **列表与导出**：筛选重置第 1 页、区分空态与 `role="alert"` 错误重试、列改动已同步 `TableExport` 与筛选方案
- [ ] **接口、AI 与缓存**：Zod 契约在 `contracts.ts`、查询键含 `identity.context`、写后正确失效缓存、AI 写工具具预览与 `approvalId`、Mock 未混入生产包
- [ ] **路由、权限与双语**：菜单/权限同步、`zh-CN.ts` 与 `en-US.ts` 键完全对齐
- [ ] **本地门禁**：通过 `vp run verify && vp run test`（涉及构建/体积或 Mock 改动补跑 `vp run build && vp run check:production`）
