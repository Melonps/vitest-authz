import { describe, expect, it } from "vitest";
import { deepEqual } from "../src/judge/deep-equal";

describe("deepEqual", () => {
	it.each([
		[1, 1, true],
		[NaN, NaN, true],
		["a", "b", false],
		[null, undefined, false],
		[{ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] }, true],
		[{ a: 1 }, { a: 1, b: undefined }, false],
		[[1, 2], [2, 1], false],
		[new Date(0), new Date(0), true],
		[new Date(0), new Date(1), false],
		[new Map([["k", { v: 1 }]]), new Map([["k", { v: 1 }]]), true],
		[new Set([1, 2]), new Set([2, 1]), true],
		[[], {}, false],
	])("%o vs %o → %s", (a, b, expected) => {
		expect(deepEqual(a, b)).toBe(expected);
	});
});
