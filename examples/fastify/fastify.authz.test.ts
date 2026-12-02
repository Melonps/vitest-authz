import { authzTest } from "../../src";
import { api } from "./api";
import { type Doc, docs, resetDb, seedDocs } from "./data";

// Authorization tests for the shared documents API.
// ---------------------------------------------------------------------------
// Actors
// ---------------------------------------------------------------------------

// Everyone is in the same workspace; access comes only from shares.
const actor = (id: string, apiKey: string) =>
	({
		id,
		role: "member",
		tenantId: "workspace-1",
		headers: { "x-api-key": apiKey },
	}) as const;

const actors = {
	olivia: actor("user-olivia", "key-olivia"),
	ed: actor("user-ed", "key-ed"),
	vic: actor("user-vic", "key-vic"),
	stan: actor("user-stan", "key-stan"),
};

type Actor = (typeof actors)[keyof typeof actors];

// ---------------------------------------------------------------------------
// Resources (seed docs)
// ---------------------------------------------------------------------------

const doc = (id: string): Doc => {
	const found = seedDocs.find((d) => d.id === id);
	if (!found) throw new Error(`unknown seed doc: ${id}`);
	return found;
};

const resources = {
	roadmap: doc("doc-roadmap"), // olivia's; ed may edit, vic may view
	handbook: doc("doc-handbook"), // olivia's; anyone with the link may view
	diary: doc("doc-diary"), // ed's; shared with nobody
};

// ---------------------------------------------------------------------------
// Rules, in the words of NOTES.md
// ---------------------------------------------------------------------------

const isOwner = (a: Actor, d: Doc) => a.id === d.ownerId;

const canView = (a: Actor, d: Doc) =>
	isOwner(a, d) || d.shares[a.id] !== undefined || d.linkSharing === "view";

const canEdit = (a: Actor, d: Doc) =>
	isOwner(a, d) || d.shares[a.id] === "edit";

const cannotView = (a: Actor, d: Doc) => !canView(a, d);

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

const actions = {
	read: { method: "GET", path: "/docs/:id" },
	editContent: {
		method: "PUT",
		path: "/docs/:id/content",
		body: { content: "tampered" },
	},
	share: {
		method: "POST",
		path: "/docs/:id/shares",
		body: { userId: "user-stan", access: "edit" },
	},
	delete: { method: "DELETE", path: "/docs/:id" },
} as const;

// ---------------------------------------------------------------------------
// Shared fixtures
// ---------------------------------------------------------------------------

/** A denied request must leave the document, shares included, as it was. */
const snapshotDoc = ({ resource }: { resource: Doc }) => docs.get(resource.id);

const anySuccess = Array.from({ length: 100 }, (_, i) => 200 + i);

// ---------------------------------------------------------------------------
// Suites
// ---------------------------------------------------------------------------

authzTest({
	name: "visible docs: missing rights answer 403",
	app: api,
	actors,
	resources,
	actions,
	scenarios: { include: ({ actor, resource }) => canView(actor, resource) },
	policy: ({ actor, resource, action }) => {
		switch (action) {
			case "read":
				return true;
			case "editContent":
				return canEdit(actor, resource);
			case "share":
			case "delete":
				return isOwner(actor, resource);
		}
	},
	expectedStatus: { allow: anySuccess, deny: [403] },
	setup: resetDb,
	snapshot: snapshotDoc,
});

authzTest({
	name: "invisible docs: every request answers 404",
	app: api,
	actors,
	resources,
	actions,
	scenarios: { include: ({ actor, resource }) => cannotView(actor, resource) },
	policy: () => false,
	expectedStatus: { allow: [], deny: [404] },
	setup: resetDb,
	snapshot: snapshotDoc,
});
