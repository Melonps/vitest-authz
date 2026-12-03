import { authzTest } from "../src";

// End-to-end check of authzTest without any web framework: the escape hatch
// `request` only has to return a fetch Response.

type Task = { id: string; ownerId: string };

const aliceTask: Task = { id: "task-1", ownerId: "user-alice" };
const bobTask: Task = { id: "task-2", ownerId: "user-bob" };
const tasks: Record<string, Task> = {
	[aliceTask.id]: aliceTask,
	[bobTask.id]: bobTask,
};

/** GET /tasks/:id that only lets the owner read. */
const getTask = (id: string, headers: Readonly<Record<string, string>>) => {
	const task = tasks[id];
	if (!task) return Response.json({ error: "Not found" }, { status: 404 });
	if (headers["x-user"] !== task.ownerId) {
		return Response.json({ error: "Forbidden" }, { status: 403 });
	}
	return Response.json(task);
};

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
	request: ({ actor, resource }) => getTask(resource.id, actor.headers),
});
