# Express example API

Invoices API for multiple organizations, built with Express. State is in memory (`data.ts`); `resetDb()` restores the seed.

## Authentication

`Authorization: Bearer <token>`. Missing or unknown token gives 401.

| Token       | User       | Organization | Role       |
| ----------- | ---------- | ------------ | ---------- |
| token-nina  | user-nina  | org-north    | owner      |
| token-oscar | user-oscar | org-north    | accountant |
| token-vera  | user-vera  | org-north    | viewer     |
| token-sam   | user-sam   | org-south    | owner      |
| token-sue   | user-sue   | (none)       | support    |

## Seed invoices

| Id     | Organization | Status   | Amount |
| ------ | ------------ | -------- | ------ |
| inv-n1 | org-north    | draft    | 100    |
| inv-n2 | org-north    | approved | 200    |
| inv-s1 | org-south    | draft    | 300    |

## Endpoints

- `GET /orgs/:orgId/invoices/:id` – invoice
- `PATCH /orgs/:orgId/invoices/:id` – body `{amount}`
- `POST /orgs/:orgId/invoices/:id/approve` – draft becomes approved
- `DELETE /orgs/:orgId/invoices/:id` – 204

## Intended authorization rules

- An invoice is reachable only through its own organization's URL. Any other `:orgId` gives 404, even if the caller belongs to that organization.
- Callers who are not members of `:orgId` get 404. Support staff count as members for reads only.
- Read: any member of the organization, and support staff.
- Edit amount: owner or accountant, draft invoices only.
- Approve and delete: owner only, draft invoices only.
- Approved invoices are locked: edit, approve and delete are denied with 403.
- Denied requests must not change state.

## Testing

Express has no `app.request()`, which vitest-authz calls to send each request. `api.ts` adapts the app: it injects the request in memory with `light-my-request` (no port is opened) and converts the result to a fetch `Response`.

The test runs the matrix twice with different `params`: once with the invoice's own organization in the URL, and once with the caller's own organization. The second run is the ID-swap probe: `/orgs/org-north/invoices/inv-s1` called by a north member.

## Known bugs

1. `GET` and `PATCH` look the invoice up by ID only, ignoring `:orgId`. A north member can read and edit south's invoice through `/orgs/org-north/invoices/inv-s1`. (`approve` and `DELETE` use the correct lookup.)
2. `PATCH` does not check the status, so approved invoices can be edited.
3. `PATCH` denies only `viewer` instead of allowing only owner and accountant, so support staff can edit any invoice.
