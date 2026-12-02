# Fastify example API

Shared documents API, built with Fastify. Access comes from each document's share list, not from roles or tenants. State is in memory (`data.ts`); `resetDb()` restores the seed.

## Authentication

`x-api-key: <key>`. Missing or unknown key gives 401.

| Key        | User        |
| ---------- | ----------- |
| key-olivia | user-olivia |
| key-ed     | user-ed     |
| key-vic    | user-vic    |
| key-stan   | user-stan   |

## Seed documents

| Id           | Owner  | Shares              | Link sharing |
| ------------ | ------ | ------------------- | ------------ |
| doc-roadmap  | olivia | ed: edit, vic: view | off          |
| doc-handbook | olivia | (none)              | view         |
| doc-diary    | ed     | (none)              | off          |

## Endpoints

- `GET /docs/:id` – document
- `PUT /docs/:id/content` – body `{content}`
- `POST /docs/:id/shares` – body `{userId, access}` with access `view` or `edit`
- `DELETE /docs/:id` – 204

## Intended authorization rules

- View: the owner, anyone in the share list, and anyone at all when link sharing is `view`.
- Edit content: the owner and users shared with `edit`.
- Share and delete: the owner only.
- A caller who cannot view a document gets 404 from every endpoint, so its existence never leaks.
- A caller who can view it but lacks the right gets 403.
- Denied requests must not change the document or its shares.

## Testing

Fastify has no `app.request()`, which vitest-authz calls to send each request. `api.ts` adapts the app: it runs the request in memory with Fastify's own `app.inject()` (no port is opened) and converts the result to a fetch `Response`.

The test splits the matrix in two with `scenarios.include`: documents the caller can view, where a denial must be 403, and documents they cannot, where every request must be 404 (`expectedStatus`).

## Known bugs

1. `PUT /docs/:id/content` checks view access instead of edit access, so viewers (vic on the roadmap, anyone on the handbook) can overwrite the content.
2. `POST /docs/:id/shares` lets editors share, so ed can grant others access to olivia's roadmap.
3. `DELETE /docs/:id` answers 403 to callers who cannot view the document, revealing that it exists (should be 404).
