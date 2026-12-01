# Security boundary

Status: Implemented transport and backend authorization boundaries.

Runtime Config accepts only a bounded public API URL and never stores secrets. The reference container validates deployment inputs, serves security headers, runs as an unprivileged user, and prevents API paths from falling back to HTML. Request IDs are generated when missing and safe values are forwarded to the backend.

The public starter page is accessible anonymously. gnester-lite owns the HttpOnly `gnester_sid` cookie at `Path=/api` and authorizes protected requests against the current `X-Auth-Context`. Writes are subject to the backend's same-origin checks. Both proxies preserve the browser Host. Runtime configuration must point to a trusted API origin. The browser never needs to read the session cookie.

PWA caches static assets only; API responses and runtime configuration use the network. See [Deployment](./deployment.md).
