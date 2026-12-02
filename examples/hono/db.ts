import { seedTasks, seedUsers, type Task, type User } from "./seed";

export const users = new Map<string, User>();
export const tasks = new Map<string, Task>();

export function reset(): void {
	users.clear();
	tasks.clear();
	for (const u of seedUsers) users.set(u.id, { ...u });
	for (const t of seedTasks) tasks.set(t.id, { ...t });
}

reset();
