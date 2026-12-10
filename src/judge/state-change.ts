import { deepEqual } from "./deep-equal.js";

export type StateChange = Readonly<{
	path: string;
	before: unknown;
	after: unknown;
}>;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" &&
	value !== null &&
	!Array.isArray(value) &&
	Object.getPrototypeOf(value) === Object.prototype;

const diff = (
	before: unknown,
	after: unknown,
	path: string,
): ReadonlyArray<StateChange> => {
	if (deepEqual(before, after)) return [];
	if (isPlainObject(before) && isPlainObject(after)) {
		const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])];
		return keys.flatMap((key) =>
			diff(before[key], after[key], path === "" ? key : `${path}.${key}`),
		);
	}
	return [{ path, before, after }];
};

export const StateChange = {
	/** Copies a snapshot so later in-place mutations of the source don't affect it. */
	capture: (value: unknown): unknown =>
		value === undefined ? undefined : structuredClone(value),

	detect: (before: unknown, after: unknown): ReadonlyArray<StateChange> =>
		diff(before, after, ""),

	format: (change: StateChange): string =>
		`${change.path === "" ? "(value)" : change.path}: ${JSON.stringify(change.before)} → ${JSON.stringify(change.after)}`,
} as const;
