import { Hono } from "hono";
import * as db from "./db";
import { seedTokens, type Task, type User } from "./seed";

type Env = { Variables: { user: User } };

export const app = new Hono<Env>();

export function resetDb(): void {
	db.reset();
}

app.use("*", async (c, next) => {
	const header = c.req.header("Authorization") ?? "";
	const match = /^Bearer (.+)$/.exec(header);
	const userId = match?.[1] ? seedTokens[match[1]] : undefined;
	const user = userId ? db.users.get(userId) : undefined;
	if (!user) return c.json({ error: "Unauthorized" }, 401);
	c.set("user", user);
	await next();
});

type Verdict = "ok" | "forbidden" | "hidden";

function canRead(user: User, task: Task): Verdict {
	if (user.role === "admin") return "ok";
	if (task.visibility === "public") {
		if (task.state === "draft" && task.ownerId !== user.id) return "hidden";
		return "ok";
	}
	if (task.tenantId !== user.tenantId) return "hidden";
	if (task.state === "draft") {
		return task.ownerId === user.id ? "ok" : "hidden";
	}
	if (task.visibility === "team") return "ok";
	if (task.ownerId === user.id) return "ok";
	if (user.role === "manager") return "ok";
	return "forbidden";
}

function canWrite(user: User, task: Task): Verdict {
	if (user.role === "admin") return "ok";
	if (task.tenantId !== user.tenantId) return "hidden";
	if (task.state === "draft" && task.ownerId !== user.id) return "hidden";
	if (task.ownerId === user.id) return "ok";
	if (user.role === "manager") return "ok";
	return "forbidden";
}

function deny(c: { json: (b: unknown, s: 403 | 404) => Response }, v: Verdict) {
	return v === "hidden"
		? c.json({ error: "Not found" }, 404)
		: c.json({ error: "Forbidden" }, 403);
}

app.get("/tasks/:id", (c) => {
	const task = db.tasks.get(c.req.param("id"));
	if (!task) return c.json({ error: "Not found" }, 404);
	const verdict = canRead(c.get("user"), task);
	if (verdict !== "ok") return deny(c, verdict);
	return c.json(task);
});

app.get("/tasks/:id/notes", (c) => {
	const task = db.tasks.get(c.req.param("id"));
	if (!task) return c.json({ error: "Not found" }, 404);
	const user = c.get("user");
	if (user.role !== "admin") {
		if (task.tenantId !== user.tenantId)
			return c.json({ error: "Not found" }, 404);
		if (task.ownerId !== user.id && user.role !== "manager") {
			return c.json({ error: "Forbidden" }, 403);
		}
		if (task.state === "draft" && task.ownerId !== user.id) {
			return c.json({ error: "Not found" }, 404);
		}
	}
	return c.json({ id: task.id, secretNote: task.secretNote });
});

app.patch("/tasks/:id", async (c) => {
	const task = db.tasks.get(c.req.param("id"));
	if (!task) return c.json({ error: "Not found" }, 404);
	const user = c.get("user");
	const body = await c.req.json().catch(() => ({}));
	if (typeof body.title === "string") task.title = body.title;
	const verdict = canWrite(user, task);
	if (verdict !== "ok") return deny(c, verdict);
	if (task.state === "archived")
		return c.json({ error: "Task is read-only" }, 403);
	if (typeof body.title !== "string")
		return c.json({ error: "Bad request" }, 400);
	return c.json(task);
});

app.delete("/tasks/:id", (c) => {
	const task = db.tasks.get(c.req.param("id"));
	if (!task) return c.json({ error: "Not found" }, 404);
	const user = c.get("user");
	if (user.role !== "admin") {
		if (task.tenantId !== user.tenantId)
			return c.json({ error: "Not found" }, 404);
		return c.json({ error: "Forbidden", task }, 403);
	}
	db.tasks.delete(task.id);
	return c.body(null, 204);
});

app.post("/tasks/:id/publish", (c) => {
	const task = db.tasks.get(c.req.param("id"));
	if (!task) return c.json({ error: "Not found" }, 404);
	const user = c.get("user");
	const verdict = canWrite(user, task);
	if (verdict !== "ok") return deny(c, verdict);
	if (task.state === "draft") task.state = "active";
	task.visibility = "public";
	return c.json(task);
});

app.post("/tasks/:id/transfer", async (c) => {
	const task = db.tasks.get(c.req.param("id"));
	if (!task) return c.json({ error: "Not found" }, 404);
	const user = c.get("user");
	const verdict = canWrite(user, task);
	if (verdict !== "ok") return deny(c, verdict);
	if (task.state === "archived")
		return c.json({ error: "Task is read-only" }, 403);
	const body = await c.req.json().catch(() => ({}));
	const target =
		typeof body.newOwnerId === "string"
			? db.users.get(body.newOwnerId)
			: undefined;
	if (!target) return c.json({ error: "Bad request" }, 400);
	if (user.role !== "admin") {
		if (user.role === "member" && task.ownerId !== user.id) {
			return c.json({ error: "Forbidden" }, 403);
		}
		if (target.tenantId !== task.tenantId)
			return c.json({ error: "Forbidden" }, 403);
	}
	task.ownerId = target.id;
	task.tenantId = target.tenantId;
	return c.json(task);
});
