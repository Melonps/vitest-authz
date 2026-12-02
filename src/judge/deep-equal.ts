const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null;

const sameEntries = (
	a: ReadonlyArray<readonly [unknown, unknown]>,
	b: ReadonlyArray<readonly [unknown, unknown]>,
): boolean =>
	a.length === b.length &&
	a.every(([key, value], i) => {
		const other = b[i];
		return (
			other !== undefined &&
			deepEqual(key, other[0]) &&
			deepEqual(value, other[1])
		);
	});

/**
 * Structural equality for snapshot data (JSON-like values, Date, Map, Set).
 * Avoids node:util so it also runs in non-Node test pools such as workerd.
 */
export const deepEqual = (a: unknown, b: unknown): boolean => {
	if (Object.is(a, b)) return true;
	if (!isRecord(a) || !isRecord(b)) return false;
	if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
	if (a instanceof Date && b instanceof Date) {
		return Object.is(a.getTime(), b.getTime());
	}
	if (Array.isArray(a) && Array.isArray(b)) {
		return a.length === b.length && a.every((v, i) => deepEqual(v, b[i]));
	}
	if (a instanceof Map && b instanceof Map) {
		return sameEntries([...a], [...b]);
	}
	if (a instanceof Set && b instanceof Set) {
		return (
			a.size === b.size &&
			[...a].every((v) => [...b].some((w) => deepEqual(v, w)))
		);
	}
	const keys = Object.keys(a);
	return (
		keys.length === Object.keys(b).length &&
		keys.every((key) => Object.hasOwn(b, key) && deepEqual(a[key], b[key]))
	);
};
