import express, { type Request, type Response } from "express";
import { type Invoice, invoices, seedTokens, type User, users } from "./data";

// Invoices API. See NOTES.md for the intended rules and the known bugs.

export const app = express();
app.use(express.json());

type Locals = { user: User };

app.use((req, res, next) => {
	const match = /^Bearer (.+)$/.exec(req.header("Authorization") ?? "");
	const userId = match?.[1] ? seedTokens[match[1]] : undefined;
	const user = userId ? users.get(userId) : undefined;
	if (!user) {
		res.status(401).json({ error: "Unauthorized" });
		return;
	}
	(res.locals as Locals).user = user;
	next();
});

const notFound = (res: Response) =>
	res.status(404).json({ error: "Not found" });
const forbidden = (res: Response, error = "Forbidden") =>
	res.status(403).json({ error });

/**
 * The caller's role in the organization named in the URL, or undefined when
 * they are not a member. Support staff get "support" in every organization.
 */
function roleIn(req: Request, res: Response): User["role"] | undefined {
	const user = (res.locals as Locals).user;
	if (user.role === "support") return "support";
	return user.orgId === req.params.orgId ? user.role : undefined;
}

/** Correct lookup: the invoice must belong to the organization in the URL. */
function findInOrg(req: Request): Invoice | undefined {
	const invoice = invoices.get(String(req.params.id));
	return invoice?.orgId === req.params.orgId ? invoice : undefined;
}

/** BUG 1: ignores the organization in the URL. */
function findById(req: Request): Invoice | undefined {
	return invoices.get(String(req.params.id));
}

app.get("/orgs/:orgId/invoices/:id", (req, res) => {
	if (!roleIn(req, res)) return notFound(res);
	const invoice = findById(req);
	if (!invoice) return notFound(res);
	res.json(invoice);
});

app.patch("/orgs/:orgId/invoices/:id", (req, res) => {
	const role = roleIn(req, res);
	if (!role) return notFound(res);
	const invoice = findById(req);
	if (!invoice) return notFound(res);
	// BUG 3: a denylist instead of an allowlist, so support staff can edit.
	if (role === "viewer") return forbidden(res);
	// BUG 2: no check that the invoice is still a draft.
	if (typeof req.body?.amount !== "number") {
		return res.status(400).json({ error: "Bad request" });
	}
	invoice.amount = req.body.amount;
	res.json(invoice);
});

app.post("/orgs/:orgId/invoices/:id/approve", (req, res) => {
	const role = roleIn(req, res);
	if (!role) return notFound(res);
	const invoice = findInOrg(req);
	if (!invoice) return notFound(res);
	if (role !== "owner") return forbidden(res);
	if (invoice.status !== "draft") return forbidden(res, "Already approved");
	invoice.status = "approved";
	res.json(invoice);
});

app.delete("/orgs/:orgId/invoices/:id", (req, res) => {
	const role = roleIn(req, res);
	if (!role) return notFound(res);
	const invoice = findInOrg(req);
	if (!invoice) return notFound(res);
	if (role !== "owner") return forbidden(res);
	if (invoice.status !== "draft") return forbidden(res, "Invoice is locked");
	invoices.delete(invoice.id);
	res.status(204).end();
});
