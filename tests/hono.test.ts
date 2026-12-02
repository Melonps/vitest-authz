import { Hono } from "hono";
import { authzTest } from "../src";

type Task = { id: string; ownerId: string };

const aliceTask: Task = { id: "task-1", ownerId: "user-alice" };
const bobTask: Task = { id: "task-2", ownerId: "user-bob" };
const tasks: Record<string, Task> = {
	[aliceTask.id]: aliceTask,
	[bobTask.id]: bobTask,
};

const app = new Hono();
app.get("/tasks/:id", (c) => {
	const task = tasks[c.req.param("id")];
	if (!task) return c.notFound();
	if (c.req.header("x-user") !== task.ownerId) {
		return c.json({ error: "Forbidden" }, 403);
	}
	return c.json(task);
});

const user = (id: string) =>
	({
		id,
		role: "member",
		tenantId: "tenant-1",
		headers: { "x-user": id },
	}) as const;

authzTest({
	name: "GET /tasks/:id",
	actors: { alice: user("user-alice"), bob: user("user-bob") },
	resources: { aliceTask, bobTask },
	actions: ["read"],
	policy: ({ actor, resource }) => actor.id === resource.ownerId,
	request: ({ actor, resource }) =>
		app.request(`/tasks/${resource.id}`, { headers: actor.headers }),
});
