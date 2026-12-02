export type OrgRole = "owner" | "accountant" | "viewer";

export type User = {
	id: string;
	name: string;
	/** null for support staff, who belong to no organization. */
	orgId: string | null;
	role: OrgRole | "support";
};

export type InvoiceStatus = "draft" | "approved";

export type Invoice = {
	id: string;
	orgId: string;
	status: InvoiceStatus;
	amount: number;
	customer: string;
};

export const seedUsers: User[] = [
	{ id: "user-nina", name: "Nina", orgId: "org-north", role: "owner" },
	{ id: "user-oscar", name: "Oscar", orgId: "org-north", role: "accountant" },
	{ id: "user-vera", name: "Vera", orgId: "org-north", role: "viewer" },
	{ id: "user-sam", name: "Sam", orgId: "org-south", role: "owner" },
	{ id: "user-sue", name: "Sue", orgId: null, role: "support" },
];

export const seedTokens: Record<string, string> = {
	"token-nina": "user-nina",
	"token-oscar": "user-oscar",
	"token-vera": "user-vera",
	"token-sam": "user-sam",
	"token-sue": "user-sue",
};

export const seedInvoices: Invoice[] = [
	{
		id: "inv-n1",
		orgId: "org-north",
		status: "draft",
		amount: 100,
		customer: "Northwind",
	},
	{
		id: "inv-n2",
		orgId: "org-north",
		status: "approved",
		amount: 200,
		customer: "Fabrikam",
	},
	{
		id: "inv-s1",
		orgId: "org-south",
		status: "draft",
		amount: 300,
		customer: "Contoso",
	},
];

export const users = new Map<string, User>();
export const invoices = new Map<string, Invoice>();

export function resetDb(): void {
	users.clear();
	invoices.clear();
	for (const u of seedUsers) users.set(u.id, { ...u });
	for (const i of seedInvoices) invoices.set(i.id, { ...i });
}

resetDb();
