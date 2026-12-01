# Testing and release evidence

Status: Implemented skeleton gate.

`pnpm run check` runs TypeScript, ESLint, documentation, runtime-config, sensitive-file and offline OpenAPI drift checks. `pnpm run verify` adds toolchain diagnostics, unit coverage, the production audit, and a standard build. `pnpm run release:check` runs three-browser starter/recovery tests, a Base-scoped Chromium PWA test, and restores a standard production `dist`.

```sh
pnpm install --frozen-lockfile
pnpm run release:check
```

The unit suite covers runtime configuration, request context, session contracts, typed failures and TanStack Vue Form submission. The [contact form test](../src/__tests__/contact-form.spec.ts) checks nested Zod errors, label and error associations, error clearing after an edit, and the transformed submission payload. Browser tests cover public startup without a backend and recovery from an invalid configuration. PWA tests cover worker scope and that runtime configuration/API responses are not precached. CI also builds a hardened container and probes standalone health plus optional API proxy behavior.

Do not carry forward old business test counts, screenshots, or Mock-only gates. New features require tests for their own behavior and published API contracts.

## Backend smoke test

With a running development backend, set `INTEGRATION_TARGET_URL` and run `pnpm run test:integration:backend` against the backend or Vite proxy. For the paired reference container, add `--gateway` to check its `/readyz` route. The script checks readiness, anonymous session lookup, request IDs, empty-login validation and cross-origin rejection. Direct and Vite tests also check the live OpenAPI endpoint.

Executed locally on 2026-12-01 with PostgreSQL and the gnester-lite development server. Direct, Vite proxy and paired Nginx requests passed the smoke test. The online and offline OpenAPI snapshots matched byte for byte. Chromium also called the frontend session client through Vite.

The 2026-12-01 Linux Playwright 1.63.0 release run passed the production audit, 12 unit tests, six tests across Chromium, Firefox and WebKit, the Base-scoped PWA test and the final production build. On macOS, the same revision passed verification, Chromium, WebKit and the separate PWA test. Local Firefox exited before page load with `Could not find profile folder`.
