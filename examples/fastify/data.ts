export type User = { id: string; name: string };

export type Access = "view" | "edit";

export type Doc = {
	id: string;
	ownerId: string;
	title: string;
	content: string;
	/** userId → access granted by the owner. */
	shares: Record<string, Access>;
	/** "view": anyone in the workspace who has the link can read it. */
	linkSharing: "off" | "view";
};

export const seedUsers: User[] = [
	{ id: "user-olivia", name: "Olivia" },
	{ id: "user-ed", name: "Ed" },
	{ id: "user-vic", name: "Vic" },
	{ id: "user-stan", name: "Stan" },
];

export const seedApiKeys: Record<string, string> = {
	"key-olivia": "user-olivia",
	"key-ed": "user-ed",
	"key-vic": "user-vic",
	"key-stan": "user-stan",
};

export const seedDocs: Doc[] = [
	{
		id: "doc-roadmap",
		ownerId: "user-olivia",
		title: "Roadmap",
		content: "Q1: ship it",
		shares: { "user-ed": "edit", "user-vic": "view" },
		linkSharing: "off",
	},
	{
		id: "doc-handbook",
		ownerId: "user-olivia",
		title: "Handbook",
		content: "Be kind",
		shares: {},
		linkSharing: "view",
	},
	{
		id: "doc-diary",
		ownerId: "user-ed",
		title: "Diary",
		content: "Dear diary",
		shares: {},
		linkSharing: "off",
	},
];

export const users = new Map<string, User>();
export const docs = new Map<string, Doc>();

export function resetDb(): void {
	users.clear();
	docs.clear();
	for (const u of seedUsers) users.set(u.id, { ...u });
	for (const d of seedDocs) docs.set(d.id, { ...d, shares: { ...d.shares } });
}

resetDb();
