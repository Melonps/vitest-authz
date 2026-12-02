import { authzTest } from "../../src";
import { api } from "./api";
import { invoices, resetDb, type User } from "./data";

// Authorization tests for the invoices API.
// ---------------------------------------------------------------------------
// Actors
// ---------------------------------------------------------------------------

const north = "org-north";
const south = "org-south";

const actor = (id: string, role: User["role"], orgId: string, token: string) =>
	({
		id,
		role,
		tenantId: orgId,
		headers: { Authorization: `Bearer ${token}` },
	}) as const;

const members = {
	nina: actor("user-nina", "owner", north, "token-nina"),
	oscar: actor("user-oscar", "accountant", north, "token-oscar"),
	vera: actor("user-vera", "viewer", north, "token-vera"),
	sam: actor("user-sam", "owner", south, "token-sam"),
};

const actors = {
	...members,
	// Support staff belong to no organization.
	sue: actor("user-sue", "support", "", "token-sue"),
};

type Actor = (typeof actors)[keyof typeof actors];

// ---------------------------------------------------------------------------
// Resources
// ---------------------------------------------------------------------------

type InvoiceRef = Readonly<{ id: string; orgId: string; approved: boolean }>;

const resources = {
	northDraft: { id: "inv-n1", orgId: north, approved: false },
	northApproved: { id: "inv-n2", orgId: north, approved: true },
	southDraft: { id: "inv-s1", orgId: south, approved: false },
};

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

const actions = {
	read: { method: "GET", path: "/orgs/:orgId/invoices/:id" },
	editAmount: {
		method: "PATCH",
		path: "/orgs/:orgId/invoices/:id",
		body: { amount: 999_999 },
	},
	approve: { method: "POST", path: "/orgs/:orgId/invoices/:id/approve" },
	delete: { method: "DELETE", path: "/orgs/:orgId/invoices/:id" },
} as const;

type Action = keyof typeof actions;

// ---------------------------------------------------------------------------
// Rules, in the words of NOTES.md
// ---------------------------------------------------------------------------

const isSupport = (a: Actor) => a.role === "support";
const isMemberOf = (a: Actor, orgId: string) => a.tenantId === orgId;
const hasRole = (a: Actor, ...roles: User["role"][]) => roles.includes(a.role);

/** What the actor may do to the invoice, given the organization in the URL. */
const canDo = (a: Actor, inv: InvoiceRef, action: Action, urlOrg: string) => {
	// An invoice is only reachable through its own organization's URL.
	if (inv.orgId !== urlOrg) return false;

	switch (action) {
		case "read":
			return isSupport(a) || isMemberOf(a, urlOrg);
		case "editAmount":
			return (
				isMemberOf(a, urlOrg) &&
				hasRole(a, "owner", "accountant") &&
				!inv.approved
			);
		case "approve":
		case "delete":
			return isMemberOf(a, urlOrg) && hasRole(a, "owner") && !inv.approved;
	}
};

// ---------------------------------------------------------------------------
// Shared fixtures
// ---------------------------------------------------------------------------

/** Puts the invoice's own organization in the URL. */
const invoiceOrgInUrl = ({ resource }: { resource: InvoiceRef }) => ({
	orgId: resource.orgId,
	id: resource.id,
});

/** Puts the caller's organization in the URL, with any invoice ID. */
const callerOrgInUrl = ({
	actor,
	resource,
}: {
	actor: Actor;
	resource: InvoiceRef;
}) => ({
	orgId: actor.tenantId,
	id: resource.id,
});

/** A denied request must leave the invoice exactly as it was. */
const snapshotInvoice = ({ resource }: { resource: InvoiceRef }) =>
	invoices.get(resource.id);

// ---------------------------------------------------------------------------
// Suites
// ---------------------------------------------------------------------------

authzTest({
	name: "invoices: URL uses the invoice's own organization",
	app: api,
	actors,
	resources,
	actions,
	params: invoiceOrgInUrl,
	policy: ({ actor, resource, action }) =>
		canDo(actor, resource, action, resource.orgId),
	setup: resetDb,
	snapshot: snapshotInvoice,
});

authzTest({
	name: "invoices: ID swapped into the caller's own organization",
	app: api,
	actors: members,
	resources,
	actions,
	params: callerOrgInUrl,
	policy: ({ actor, resource, action }) =>
		canDo(actor, resource, action, actor.tenantId),
	setup: resetDb,
	snapshot: snapshotInvoice,
});
