# vitest-authz

**Test for your authorization rules.**

Authorization matrix testing for [Hono](https://hono.dev) and [Vitest](https://vitest.dev).
Declare your actors, resources and actions, vitest-authz generates every combination, calls your real API, and fails when someone can touch what they shouldn't.
Catch BOLA / IDOR vulnerabilities before they reach production.

```
Alice → Alice's task → read   ✓ allow
Alice → Bob's task   → read   ✗ BOLA detected (200 OK)
Bob   → Alice's task → update ✗ denied with 403, but the task was modified
```

## Why

There is no clever technique in here. Looping over users and resources is something you could write yourself in an afternoon.

The problem is that everyone does write it themselves, and differently every time. Each project ends up with its own way of testing authorization: some check only the happy path, some forget the ID-swap case, some check the status but not the database. The same happens when an AI writes the tests: ask twice, get two different styles, with different gaps.

vitest-authz is a fixed shape for these tests. You declare who, what and how, and the cases that usually get skipped (_Alice swaps the ID and reads Bob's task_, _a 403 that still writes to the database_) are covered by default. Reviewing a declaration is easier than reviewing dozens of hand-written cases, whether a person or an AI wrote them.

## Install

```sh
npm install -D vitest-authz
```

Requires Vitest 3, 4 or 5 and an app with Hono's `app.request()`.
Express and Fastify need a small adapter (see `examples/`).

## Quick start

```ts
// tasks.authz.test.ts
import { authzTest } from "vitest-authz";
import { app } from "../src/app";

authzTest({
	app,
	actors: {
		alice: {
			id: "u-alice",
			role: "member",
			tenantId: "t1",
			headers: { Authorization: "Bearer alice" },
		},
		bob: {
			id: "u-bob",
			role: "member",
			tenantId: "t1",
			headers: { Authorization: "Bearer bob" },
		},
		admin: {
			id: "u-admin",
			role: "admin",
			tenantId: "t1",
			headers: { Authorization: "Bearer admin" },
		},
	},

	resources: {
		aliceTask: { id: "task-1", ownerId: "u-alice" },
		bobTask: { id: "task-2", ownerId: "u-bob" },
	},

	actions: {
		read: { method: "GET", path: "/tasks/:id" },
		update: { method: "PATCH", path: "/tasks/:id", body: { title: "x" } },
		delete: { method: "DELETE", path: "/tasks/:id" },
	},

	policy: ({ actor, resource, action }) => {
		if (actor.role === "admin") return true;
		return actor.id === resource.ownerId && action !== "delete";
	},
});
```

That's 3 × 2 × 3 = **18 test cases**. When one fails, you see exactly where:

```
BOLA detected

Actor:    alice
Resource: bobTask
Action:   read
Request:  GET /tasks/task-2
Expected: Deny
Actual:   200

Possible BOLA vulnerability
```

## How a case is judged

| Policy says | Response                                     | Result                                                 |
| ----------- | -------------------------------------------- | ------------------------------------------------------ |
| allow       | 2xx                                          | ✓                                                      |
| deny        | 403 / 404                                    | ✓ (✗ if `snapshot` shows the resource changed)         |
| deny        | 2xx with data in the body                    | ✗ BOLA: the response is shown                          |
| deny        | 2xx that changed the resource (`snapshot`)   | ✗ BOLA: the diff is shown                              |
| deny        | 2xx read with no data (`[]`, `null`, …)      | ✓ nothing leaked                                       |
| deny        | 2xx write with no data, `snapshot` unchanged | ✓ nothing changed                                      |
| deny        | 2xx write with no data, no `snapshot`        | ✗ unverified: add `snapshot`                           |
| allow       | 403 / 404                                    | ✗ legitimate access blocked                            |
| either      | 401                                          | ✗ the actor's credentials are broken — fix the fixture |

APIs that scope every query to the caller's tenant often answer someone else's ID with `200 []` or `200 {"ok":true}` instead of 404. That is not a leak, so vitest-authz looks at the body before calling it one. A body "has data" when it contains any non-empty string or non-zero number: `[]`, `null`, `{}`, `{"ok":true}` and `{"items":[],"total":0}` have none. The coverage report counts how many denied scenarios passed this way.

Change the accepted statuses with `expectedStatus: { allow: [200], deny: [404] }`.

## Recipes

### Catch denied requests that still write

Pass `setup` to reset fixtures and `snapshot` to read the resource. A denied case fails if the snapshot changes.

```ts
authzTest({
	// ...
	setup: () => resetDb(),
	snapshot: ({ resource }) => db.task.findById(resource.id),
});
```

```
Denied operation changed state
...
Request was denied, but the resource state changed:
  title: "Original" → "x"
```

### Path params and ID swapping

`:name` segments are filled from `params` (default: `{ id: resource.id }`). Point the URL at the actor's own tenant while using someone else's resource ID — the classic BOLA probe:

```ts
authzTest({
	// ...
	actions: { read: { method: "GET", path: "/orgs/:orgId/invoices/:id" } },
	params: ({ actor, resource }) => ({ orgId: actor.tenantId, id: resource.id }),
});
```

### Per-scenario bodies

`body` and `headers` accept a function of the scenario:

```ts
transfer: {
  method: "POST",
  path: "/tasks/:id/transfer",
  body: ({ resource }) => ({ newOwnerId: resource.ownerId }),
},
```

### Custom requests

For anything the declarative form can't express, pass action names and a `request` function instead of `app`:

```ts
authzTest({
	// ...
	actions: ["read"],
	request: ({ actor, resource }) =>
		app.request(`/tasks/${resource.id}`, { headers: actor.headers }),
});
```

### Filtering scenarios

```ts
scenarios: { include: ({ action }) => action !== "delete" },
```

## Coverage report

Each suite prints a summary of what it covered:

```
Authorization Coverage
──────────────────────────────────────
Actors:      3
Resources:   2
Actions:     3
Scenarios:   18


Allowed:
  Passed: 10
  Failed: 0

Denied:
  Passed: 8
  Failed: 0

Coverage:
  18 / 18 (100%)

✓ No unauthorized access detected
```

> [!NOTE]
> Vitest hides console output of passing tests by default. Run with `--silent=false` to see the report.

Coverage here means _declared scenarios executed_, not code coverage: it shows that every actor × resource × action you declared was tested, not that every branch of your authorization code was hit.

## Writing a good policy

**Don't reuse your production authorization function as the policy.** If the test and the app share the same logic, they share the same bugs. Write the rules you _expect_, as plainly as possible.

## License

MIT
