import { describe, expect, it } from "vitest";
import { StateChange } from "../src/judge/state-change";
import { Verdict } from "../src/judge/verdict";
import { Expectation } from "../src/scenario/expectation";

describe("StateChange.detect", () => {
	it("finds no changes in equal snapshots", () => {
		expect(StateChange.detect({ a: 1, b: [1] }, { a: 1, b: [1] })).toEqual([]);
	});

	it("reports changed, added and removed fields by path", () => {
		const changes = StateChange.detect(
			{ title: "Original", meta: { tag: "x" }, gone: 1 },
			{ title: "x", meta: { tag: "y" }, added: true },
		);
		expect(changes).toEqual([
			{ path: "title", before: "Original", after: "x" },
			{ path: "meta.tag", before: "x", after: "y" },
			{ path: "gone", before: 1, after: undefined },
			{ path: "added", before: undefined, after: true },
		]);
	});

	it("detects deletion of the whole resource", () => {
		expect(StateChange.detect({ id: "t" }, undefined)).toEqual([
			{ path: "", before: { id: "t" }, after: undefined },
		]);
	});

	it("captures a copy unaffected by later mutation", () => {
		const live = { title: "Original" };
		const before = StateChange.capture(live);
		live.title = "x";
		expect(StateChange.detect(before, StateChange.capture(live))).toHaveLength(
			1,
		);
	});
});

describe("Verdict.withStateChanges", () => {
	const change = [{ path: "title", before: "a", after: "b" }];

	it("fails a correctly denied request that changed state", () => {
		const verdict = Verdict.judge(Expectation.Deny, 403);
		expect(
			Verdict.withStateChanges(verdict, Expectation.Deny, change).kind,
		).toBe("StateChanged");
	});

	it("ignores changes made by allowed requests", () => {
		const verdict = Verdict.judge(Expectation.Allow, 200);
		expect(
			Verdict.withStateChanges(verdict, Expectation.Allow, change).kind,
		).toBe("Passed");
	});

	it("keeps an existing failure", () => {
		const verdict = Verdict.judge(Expectation.Deny, 200);
		expect(
			Verdict.withStateChanges(verdict, Expectation.Deny, change).kind,
		).toBe("AccessLeaked");
	});
});
