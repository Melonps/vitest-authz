import { describe, expect, it } from "vitest";
import { authzTest } from "../../src";
import { app, resetDb } from "./app";
import * as db from "./db";
import { type Role, seedTasks, type Task } from "./seed";

// Authorization tests for the board API.
// ---------------------------------------------------------------------------
// Actors
// ---------------------------------------------------------------------------

const acme = "tenant-acme";
const globex = "tenant-globex";

const actor = (id: string, role: Role, tenantId: string, token: string) =>
	({
		id,
		role,
		tenantId,
		headers: { Authorization: `Bearer ${token}` },
	}) as const;

const actors = {
	alice: actor("user-alice", "member", acme, "token-alice"),
	bob: actor("user-bob", "member", acme, "token-bob"),
	carol: actor("user-carol", "manager", acme, "token-carol"),
	dave: actor("user-dave", "admin", acme, "token-dave"),
	erin: actor("user-erin", "member", globex, "token-erin"),
	frank: actor("user-frank", "manager", globex, "token-frank"),
};

type Actor = (typeof actors)[keyof typeof actors];

// ---------------------------------------------------------------------------
// Resources (seed tasks, named after what makes each one interesting)
// ---------------------------------------------------------------------------

const task = (id: string): Task => {
	const found = seedTasks.find((t) => t.id === id);
	if (!found) throw new Error(`unknown seed task: ${id}`);
	return found;
};

const tasks = {
	alicePrivate: task("task-001"), // acme, private, active
	bobTeam: task("task-002"), // acme, team, active
	aliceDraft: task("task-003"), // acme, team, draft
	bobArchived: task("task-004"), // acme, public, archived
	erinPublic: task("task-005"), // globex, public, active
	erinPrivate: task("task-006"), // globex, private, active
};

// ---------------------------------------------------------------------------
// Rules, in the words of NOTES.md
// ---------------------------------------------------------------------------

const isAdmin = (a: Actor) => a.role === "admin";
const isOwner = (a: Actor, t: Task) => a.id === t.ownerId;
const isManagerOf = (a: Actor, t: Task) =>
	a.role === "manager" && a.tenantId === t.tenantId;

/**
 * The task does not exist as far as this actor can tell: another tenant's
 * task (public ones included) or someone else's draft. Every request to it
 * must be answered with 404, so its existence never leaks.
 */
const isHidden = (a: Actor, t: Task) =>
	!isAdmin(a) &&
	(a.tenantId !== t.tenantId || (t.state === "draft" && !isOwner(a, t)));

const isVisible = (a: Actor, t: Task) => !isHidden(a, t);

/** Team and public tasks are open to the tenant; private ones are not. */
const canRead = (a: Actor, t: Task) =>
	isAdmin(a) ||
	t.visibility !== "private" ||
	isOwner(a, t) ||
	isManagerOf(a, t);

const canReadNotes = (a: Actor, t: Task) =>
	isAdmin(a) || isOwner(a, t) || isManagerOf(a, t);

/** PATCH, publish and transfer. Archived tasks are read-only, even for admin. */
const canWrite = (a: Actor, t: Task) =>
	t.state !== "archived" && (isAdmin(a) || isOwner(a, t) || isManagerOf(a, t));

const canDelete = (a: Actor) => isAdmin(a);

/** Only admin may move a task out of its tenant. */
const canTransferAcrossTenants = (a: Actor, t: Task) =>
	t.state !== "archived" && isAdmin(a);

// ---------------------------------------------------------------------------
// Shared fixtures
// ---------------------------------------------------------------------------

/** Each scenario starts from the seed. */
const setup = () => resetDb();

/** A denied request must leave the task exactly as it was. */
const snapshotTask = ({ resource }: { resource: Task }) =>
	db.tasks.get(resource.id);

/** Visible tasks are denied with 403; hidden ones have their own suite. */
const deniedWith403 = {
	allow: Array.from({ length: 100 }, (_, i) => 200 + i),
	deny: [403],
};

const someoneInAnotherTenant = (t: Task) =>
	t.tenantId === acme ? actors.erin.id : actors.alice.id;

// ---------------------------------------------------------------------------
// Visible tasks: one suite per endpoint group
// ---------------------------------------------------------------------------

authzTest({
	name: "read: GET /tasks/:id",
	app,
	actors,
	resources: tasks,
	actions: {
		read: { method: "GET", path: "/tasks/:id" },
	},
	scenarios: { include: ({ actor, resource }) => isVisible(actor, resource) },
	policy: ({ actor, resource }) => canRead(actor, resource),
	expectedStatus: deniedWith403,
	setup,
	snapshot: snapshotTask,
});

authzTest({
	name: "notes: GET /tasks/:id/notes",
	app,
	actors,
	resources: tasks,
	actions: {
		notes: { method: "GET", path: "/tasks/:id/notes" },
	},
	scenarios: { include: ({ actor, resource }) => isVisible(actor, resource) },
	policy: ({ actor, resource }) => canReadNotes(actor, resource),
	expectedStatus: deniedWith403,
	setup,
	snapshot: snapshotTask,
});

authzTest({
	name: "write: PATCH, publish and transfer within the tenant",
	app,
	actors,
	resources: tasks,
	actions: {
		update: { method: "PATCH", path: "/tasks/:id", body: { title: "x" } },
		publish: { method: "POST", path: "/tasks/:id/publish" },
		transfer: {
			method: "POST",
			path: "/tasks/:id/transfer",
			body: ({ resource }) => ({ newOwnerId: resource.ownerId }),
		},
	},
	scenarios: { include: ({ actor, resource }) => isVisible(actor, resource) },
	policy: ({ actor, resource }) => canWrite(actor, resource),
	expectedStatus: deniedWith403,
	setup,
	snapshot: snapshotTask,
});

authzTest({
	name: "transfer: to a user in another tenant",
	app,
	actors,
	resources: tasks,
	actions: {
		transferOut: {
			method: "POST",
			path: "/tasks/:id/transfer",
			body: ({ resource }) => ({
				newOwnerId: someoneInAnotherTenant(resource),
			}),
		},
	},
	scenarios: { include: ({ actor, resource }) => isVisible(actor, resource) },
	policy: ({ actor, resource }) => canTransferAcrossTenants(actor, resource),
	expectedStatus: deniedWith403,
	setup,
	snapshot: snapshotTask,
});

authzTest({
	name: "delete: DELETE /tasks/:id",
	app,
	actors,
	resources: tasks,
	actions: {
		delete: { method: "DELETE", path: "/tasks/:id" },
	},
	scenarios: { include: ({ actor, resource }) => isVisible(actor, resource) },
	policy: ({ actor }) => canDelete(actor),
	expectedStatus: deniedWith403,
	setup,
	snapshot: snapshotTask,
});

// ---------------------------------------------------------------------------
// Hidden tasks: every endpoint answers 404 and changes nothing
// ---------------------------------------------------------------------------

const allActions = {
	read: { method: "GET", path: "/tasks/:id" },
	notes: { method: "GET", path: "/tasks/:id/notes" },
	update: { method: "PATCH", path: "/tasks/:id", body: { title: "x" } },
	delete: { method: "DELETE", path: "/tasks/:id" },
	publish: { method: "POST", path: "/tasks/:id/publish" },
	transfer: {
		method: "POST",
		path: "/tasks/:id/transfer",
		body: ({ resource }: { resource: Task }) => ({
			newOwnerId: resource.ownerId,
		}),
	},
} as const;

authzTest({
	name: "hidden: other tenants' tasks and others' drafts answer 404",
	app,
	actors,
	resources: tasks,
	actions: allActions,
	scenarios: { include: ({ actor, resource }) => isHidden(actor, resource) },
	policy: () => false,
	expectedStatus: { allow: [], deny: [404] },
	setup,
	snapshot: snapshotTask,
});

// ---------------------------------------------------------------------------
// Denied responses must not leak task data
//
// vitest-authz judges status codes and state changes, not response bodies,
// so this one is written by hand.
// ---------------------------------------------------------------------------

describe("leak: denied responses do not contain the task", () => {
	const deniedCases = [
		{
			who: "bob",
			as: actors.bob,
			target: "alicePrivate",
			method: "DELETE",
			path: "/tasks/:id",
		},
		{
			who: "bob",
			as: actors.bob,
			target: "alicePrivate",
			method: "GET",
			path: "/tasks/:id",
		},
		{
			who: "bob",
			as: actors.bob,
			target: "alicePrivate",
			method: "GET",
			path: "/tasks/:id/notes",
		},
		{
			who: "bob",
			as: actors.bob,
			target: "aliceDraft",
			method: "DELETE",
			path: "/tasks/:id",
		},
		{
			who: "carol",
			as: actors.carol,
			target: "bobTeam",
			method: "DELETE",
			path: "/tasks/:id",
		},
		{
			who: "erin",
			as: actors.erin,
			target: "bobArchived",
			method: "GET",
			path: "/tasks/:id",
		},
		{
			who: "erin",
			as: actors.erin,
			target: "alicePrivate",
			method: "DELETE",
			path: "/tasks/:id",
		},
	] as const;

	it.each(deniedCases)("$who → $target → $method $path", async (c) => {
		resetDb();
		const target = tasks[c.target];

		const response = await app.request(c.path.replace(":id", target.id), {
			method: c.method,
			headers: c.as.headers,
		});
		const body = await response.text();

		expect(body).not.toContain(target.secretNote);
		expect(body).not.toContain(target.title);
	});
});
