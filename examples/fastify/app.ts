import Fastify, { type FastifyReply, type FastifyRequest } from "fastify";
import {
	type Access,
	type Doc,
	docs,
	seedApiKeys,
	type User,
	users,
} from "./data";

// Shared documents API. See NOTES.md for the intended rules and the known bugs.

export const app = Fastify();

type Req = FastifyRequest<{
	Params: { id: string };
	Body: { content?: unknown; userId?: unknown; access?: unknown } | undefined;
}>;

const callers = new WeakMap<FastifyRequest, User>();

const callerOf = (req: FastifyRequest): User => {
	const user = callers.get(req);
	if (!user) throw new Error("authentication hook did not run");
	return user;
};

app.addHook("onRequest", async (req, reply) => {
	const key = req.headers["x-api-key"];
	const userId = typeof key === "string" ? seedApiKeys[key] : undefined;
	const user = userId ? users.get(userId) : undefined;
	if (!user) return reply.code(401).send({ error: "Unauthorized" });
	callers.set(req, user);
});

const isOwner = (user: User, doc: Doc) => doc.ownerId === user.id;

const canView = (user: User, doc: Doc) =>
	isOwner(user, doc) ||
	doc.shares[user.id] !== undefined ||
	doc.linkSharing === "view";

const canEdit = (user: User, doc: Doc) =>
	isOwner(user, doc) || doc.shares[user.id] === "edit";

const notFound = (reply: FastifyReply) =>
	reply.code(404).send({ error: "Not found" });
const forbidden = (reply: FastifyReply) =>
	reply.code(403).send({ error: "Forbidden" });

/** Loads the doc, answering 404 when it is missing or the caller cannot see it. */
function visibleDoc(req: Req, reply: FastifyReply): Doc | undefined {
	const doc = docs.get(req.params.id);
	if (!doc || !canView(callerOf(req), doc)) {
		notFound(reply);
		return undefined;
	}
	return doc;
}

app.get("/docs/:id", async (req: Req, reply) => {
	const doc = visibleDoc(req, reply);
	if (!doc) return reply;
	return doc;
});

app.put("/docs/:id/content", async (req: Req, reply) => {
	const doc = visibleDoc(req, reply);
	if (!doc) return reply;
	// BUG 1: checks view access instead of edit access.
	if (!canView(callerOf(req), doc)) return forbidden(reply);
	if (typeof req.body?.content !== "string") {
		return reply.code(400).send({ error: "Bad request" });
	}
	doc.content = req.body.content;
	return doc;
});

app.post("/docs/:id/shares", async (req: Req, reply) => {
	const doc = visibleDoc(req, reply);
	if (!doc) return reply;
	// BUG 2: editors may share; only the owner should.
	if (!canEdit(callerOf(req), doc)) return forbidden(reply);
	const { userId, access } = req.body ?? {};
	if (
		typeof userId !== "string" ||
		!users.has(userId) ||
		(access !== "view" && access !== "edit")
	) {
		return reply.code(400).send({ error: "Bad request" });
	}
	doc.shares[userId] = access as Access;
	return doc;
});

app.delete("/docs/:id", async (req: Req, reply) => {
	const doc = docs.get(req.params.id);
	if (!doc) return notFound(reply);
	// BUG 3: answers 403 before checking visibility, so strangers learn the
	// document exists.
	if (!isOwner(callerOf(req), doc)) return forbidden(reply);
	docs.delete(doc.id);
	return reply.code(204).send();
});
