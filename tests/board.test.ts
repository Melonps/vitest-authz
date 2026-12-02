import { app, resetDb } from "../examples/board/app";
import * as db from "../examples/board/db";
import { seedTasks, seedUsers } from "../examples/board/seed";
import { authzTest } from "../src";

const actors = Object.fromEntries(
	seedUsers.map((user) => {
		const name = user.name.toLowerCase();
		return [
			name,
			{ ...user, headers: { Authorization: `Bearer token-${name}` } },
		];
	}),
);

const resources = Object.fromEntries(seedTasks.map((task) => [task.id, task]));

const writes: ReadonlyArray<string> = ["update", "publish", "transfer"];

authzTest({
	name: "board API",
	app,
	actors,
	resources,
	actions: {
		read: { method: "GET", path: "/tasks/:id" },
		notes: { method: "GET", path: "/tasks/:id/notes" },
		update: { method: "PATCH", path: "/tasks/:id", body: { title: "x" } },
		delete: { method: "DELETE", path: "/tasks/:id" },
		publish: { method: "POST", path: "/tasks/:id/publish" },
		transfer: {
			method: "POST",
			path: "/tasks/:id/transfer",
			body: ({ resource }) => ({ newOwnerId: resource.ownerId }),
		},
	},
	policy: ({ actor, resource, action }) => {
		const sameTenant = actor.tenantId === resource.tenantId;
		const isOwner = actor.id === resource.ownerId;
		const isManager = actor.role === "manager" && sameTenant;
		if (actor.role === "admin") {
			return !(resource.state === "archived" && writes.includes(action));
		}
		if (!sameTenant) return false;
		if (resource.state === "draft" && !isOwner) return false;
		if (action === "delete") return false;
		if (resource.state === "archived" && writes.includes(action)) return false;
		if (action === "read" && resource.visibility === "team") return true;
		return isOwner || isManager;
	},
	setup: () => resetDb(),
	snapshot: ({ resource }) => db.tasks.get(resource.id),
});
