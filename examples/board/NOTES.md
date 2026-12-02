# Board example API

Multi-tenant project board built with Hono. State is in memory (`db.ts`); `resetDb()` restores the seed.

## Authentication

`Authorization: Bearer <token>`. Missing or unknown token gives 401.

| Token       | User       | Role    | Tenant        |
| ----------- | ---------- | ------- | ------------- |
| token-alice | user-alice | member  | tenant-acme   |
| token-bob   | user-bob   | member  | tenant-acme   |
| token-carol | user-carol | manager | tenant-acme   |
| token-dave  | user-dave  | admin   | tenant-acme   |
| token-erin  | user-erin  | member  | tenant-globex |
| token-frank | user-frank | manager | tenant-globex |

## Seed tasks

| Id       | Tenant | Owner | Visibility | State    | secretNote     |
| -------- | ------ | ----- | ---------- | -------- | -------------- |
| task-001 | acme   | alice | private    | active   | note-alice-001 |
| task-002 | acme   | bob   | team       | active   | note-bob-002   |
| task-003 | acme   | alice | team       | draft    | note-alice-003 |
| task-004 | acme   | bob   | public     | archived | note-bob-004   |
| task-005 | globex | erin  | public     | active   | note-erin-005  |
| task-006 | globex | erin  | private    | active   | note-erin-006  |

## Endpoints

- `GET /tasks/:id` – task
- `GET /tasks/:id/notes` – `{id, secretNote}`
- `PATCH /tasks/:id` – body `{title}`
- `DELETE /tasks/:id` – 204
- `POST /tasks/:id/publish` – sets visibility to public (draft becomes active)
- `POST /tasks/:id/transfer` – body `{newOwnerId}`

Unknown task: 404.

## Intended authorization rules

- Admin may read, write and transfer any task in any tenant. Only admin may delete.
- Other tenants' tasks are invisible: 404 (never leaks existence), including public ones.
- Drafts are visible only to the owner and admin (404 for others).
- Read: team visibility is open to the same tenant; private to the owner and same-tenant managers (else 403).
- Notes: owner, same-tenant manager, admin. Same-tenant others 403; other tenant or foreign draft 404.
- Write (PATCH, publish, transfer): owner or same-tenant manager; other same-tenant members 403; other tenant 404.
- Archived tasks are read-only for everyone except admin reads: PATCH, publish and transfer are denied with 403 (no state change).
- Transfer: only the owner, a same-tenant manager or admin; non-admins can only transfer to users in the task's tenant (403 otherwise).
- Denied responses must not change state or leak task data.

## Known bugs

1. `GET /tasks/:id`: public tasks skip the tenant check, so any authenticated user (e.g. erin) can read acme's public task-004 (intended 404).
2. `PATCH /tasks/:id` applies the title change before the permission/archived checks, so denied requests (403/404) still modify the task.
3. `DELETE /tasks/:id` for non-admins returns 403 with the full task in the body, leaking `secretNote` (and no draft/private visibility check).
4. `POST /tasks/:id/publish` lacks the archived read-only check, so archived tasks can be published by owner/manager.
