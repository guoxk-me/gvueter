# gnester-lite API contracts

The backend controllers and Swagger DTOs own the contract. Development and test expose Swagger UI at `/docs` and the OpenAPI document at `/docs-json`. Production disables both. Health probes, session lookup, login, logout and shared errors have explicit schemas. Other management endpoints have route and tag metadata.

## Updating the contract

Run `pnpm run openapi:export` in gnester-lite for an offline export. In this repository run either of the following commands.

```sh
pnpm run api:sync --source ../gnester-lite/openapi.json
pnpm run api:sync --source http://127.0.0.1:3000/docs-json
```

Review and commit the [snapshot](../contracts/gnester-lite.openapi.json) and [generated types](../src/api/generated/schema.d.ts) together. `pnpm run api:generate` regenerates from the snapshot. `pnpm run api:check` compares it to the declarations offline. Changes in the backend enter this gate when a new export is synced.

## Session lookup

`fetchCurrentSession(signal?)` requests `GET /api/auth/session`. Anonymous sessions return `{ data: null }`. Signed-in sessions return the user, grants, expiry, password-change flag and auth context. The [client](../src/api/client.ts) checks the method, path, request body and response type against OpenAPI. Zod checks incoming JSON at runtime. Handwritten validators cover only the endpoints consumed by the frontend.

`ApiError` distinguishes HTTP, network, timeout, cancellation and contract failures. It retains business codes, field errors and the backend request ID when available. The client sends an HttpOnly session cookie through the browser. A session owner can supply the current context through `configureAuthContext` for protected operations. The starter page works independently of the backend.
