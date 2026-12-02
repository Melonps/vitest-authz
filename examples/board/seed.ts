export type Role = "member" | "manager" | "admin";
export type Visibility = "private" | "team" | "public";
export type TaskState = "draft" | "active" | "archived";

export type User = {
	id: string;
	name: string;
	role: Role;
	tenantId: string;
};

export type Task = {
	id: string;
	tenantId: string;
	ownerId: string;
	visibility: Visibility;
	state: TaskState;
	title: string;
	secretNote: string;
};

export const seedUsers: User[] = [
	{ id: "user-alice", name: "Alice", role: "member", tenantId: "tenant-acme" },
	{ id: "user-bob", name: "Bob", role: "member", tenantId: "tenant-acme" },
	{ id: "user-carol", name: "Carol", role: "manager", tenantId: "tenant-acme" },
	{ id: "user-dave", name: "Dave", role: "admin", tenantId: "tenant-acme" },
	{ id: "user-erin", name: "Erin", role: "member", tenantId: "tenant-globex" },
	{
		id: "user-frank",
		name: "Frank",
		role: "manager",
		tenantId: "tenant-globex",
	},
];

export const seedTokens: Record<string, string> = {
	"token-alice": "user-alice",
	"token-bob": "user-bob",
	"token-carol": "user-carol",
	"token-dave": "user-dave",
	"token-erin": "user-erin",
	"token-frank": "user-frank",
};

export const seedTasks: Task[] = [
	{
		id: "task-001",
		tenantId: "tenant-acme",
		ownerId: "user-alice",
		visibility: "private",
		state: "active",
		title: "Alice private active",
		secretNote: "note-alice-001",
	},
	{
		id: "task-002",
		tenantId: "tenant-acme",
		ownerId: "user-bob",
		visibility: "team",
		state: "active",
		title: "Bob team active",
		secretNote: "note-bob-002",
	},
	{
		id: "task-003",
		tenantId: "tenant-acme",
		ownerId: "user-alice",
		visibility: "team",
		state: "draft",
		title: "Alice team draft",
		secretNote: "note-alice-003",
	},
	{
		id: "task-004",
		tenantId: "tenant-acme",
		ownerId: "user-bob",
		visibility: "public",
		state: "archived",
		title: "Bob public archived",
		secretNote: "note-bob-004",
	},
	{
		id: "task-005",
		tenantId: "tenant-globex",
		ownerId: "user-erin",
		visibility: "public",
		state: "active",
		title: "Erin public active",
		secretNote: "note-erin-005",
	},
	{
		id: "task-006",
		tenantId: "tenant-globex",
		ownerId: "user-erin",
		visibility: "private",
		state: "active",
		title: "Erin private active",
		secretNote: "note-erin-006",
	},
];
