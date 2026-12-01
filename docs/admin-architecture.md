# Frontend architecture

Status: Implemented starter and optional gnester-lite contract client.

The startup path validates `runtime-config.json` before Vue mounts, configures a shared Axios client, reconciles the optional PWA worker, then installs Vue Router, Pinia, Vue Query, and i18n. The only route is a public starter page. A route-access callback and optional session-context provider are the retained extension points for future authentication.

`src/components/ui` contains official shadcn-vue primitives. The old admin composite, table framework, appearance system, and business feature modules were removed. The stylesheet keeps only the neutral variables needed by the primitives; no theme switcher or user-specific appearance state runs.

On 2026-09-23, all 65 installed UI component groups were compared file by file with the current `@shadcn/*` registry returned by shadcn-vue CLI 2.8.2. Of 430 registry source files, 340 match locally after quote, whitespace, and registry import-path differences are ignored. The other 90 have local behavior or markup differences; examples include button accessibility, chart lifecycle, toast wrapping, and calendar navigation. `chart-context.ts` is one additional local support file required by the installed chart primitive. Some upstream snippets contain bare CSS tokens where the local source has valid strings, so wholesale replacement would break type checking. No registry source was overwritten in this cleanup. Recheck each differing primitive with its consumers before adopting a future registry change.

## Forms

Use `useForm` from `@tanstack/vue-form` with Zod 4. Bind a native form's submit event to `form.handleSubmit()`. For each `form.Field`, bind the input to the slot's `state.value`, `field.handleChange` and `field.handleBlur`. For a list, use a field with `mode="array"` and bind each child by its indexed field name.

Use the existing `Field`, `FieldLabel`, `Input` and `FieldError` components. Connect the label to the input ID and link visible errors with `aria-describedby` and `aria-invalid`. Pass the Zod schema directly to the form validator. When it transforms input, submit the output of `schema.parse(value)` (or `parseAsync` for asynchronous schemas). The [contact form fixture](../src/__tests__/fixtures/ContactForm.vue) exercises these bindings in a mounted form.

## Source layout

- `src/config`: closed public runtime configuration and startup recovery.
- `src/lib/http.ts`: API base URL, request ID, session cookie and auth-context header.
- `src/api`: generated OpenAPI types, response validation, session lookup and typed failures.
- `src/router`: public route and optional access policy hook.
- `src/i18n`: small starter/PWA copy.
- `src/features/pwa`: optional install/update lifecycle and network-only API/config boundary.
- `src/pages/HomePage.vue`: deployment-visible, backend-independent entry point.

New business code should be added as a separate feature after its gnester-lite API contract is known. Never infer authorization from the frontend guard alone.
