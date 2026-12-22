---
description: Rules for domain API Zod contracts, identity-scoped TanStack Query keys, confirmed writes, RBAC/data scopes, menus, and i18n in gvueter.
---

# 接口契约、查询缓存与国际化

## API 模块与查询缓存

- 领域 API 放在 `src/api/<domain>/`：`contracts.ts` 用 Zod 声明契约与类型，`index.ts` 导出契约、HTTP 请求函数与领域查询键。
- 页面与 feature 统一通过领域 API 取数，复用 [src/api/client.ts](../../src/api/client.ts)；禁止页面自行保存 Cookie、手工拼接鉴权头（同源 CSRF 与 `X-Auth-Context` 由认证桥接统一处理）或绕过封装请求。
- 所有查询缓存与失效均使用领域查询键并带身份前缀：`useQueryRuntime().identity.value?.context ?? ''`（[src/query/runtime.ts](../../src/query/runtime.ts)）。
- 写操作优先复用 [src/query/use-resource-mutation.ts](../../src/query/use-resource-mutation.ts)；需要操作编号与回执恢复的写入（如发布、上传），在确认后端支持对应回执后接入 [src/query/confirmed-write.ts](../../src/query/confirmed-write.ts)。

## 路由、菜单、权限与数据范围

- 受限页面在 [src/router/routes.ts](../../src/router/routes.ts) 声明权限，按钮使用 [Can.vue](../../src/features/auth/Can.vue) 或 [src/auth/permissions.ts](../../src/auth/permissions.ts) 做同源判断；理解 5 种数据范围（全部 / 本部门及子部门 / 本部门 / 本人 / 自定义部门，无有效部门收缩为本人）。
- 菜单分组维护在 [src/router/menu-groups.json](../../src/router/menu-groups.json)，页面元数据维护在 [src/router/page-meta.ts](../../src/router/page-meta.ts)（支持 `meta.badge`、HTTPS 外链与只读沙箱 `EmbeddedPage.vue`）。

## 国际化与后端契约核对

- 按 `common`、`shell`、`pages` 等命名空间同步维护 [src/locales/zh-CN.ts](../../src/locales/zh-CN.ts) 与 [src/locales/en-US.ts](../../src/locales/en-US.ts)（递归键一致性测试校验对齐）。
- 后端接口变更后运行 `pnpm run check:contract -- --strict` 对照 `../gnester-lite/openapi.json`。该脚本主要校验 **HTTP 方法与路径**，字段级变动必须同步核对 `contracts.ts` 与测试。
