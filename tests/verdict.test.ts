import { describe, expect, it } from "vitest";
import { type Observation, Verdict } from "../src/judge/verdict";
import { Expectation } from "../src/scenario/expectation";

/** A response with a body full of data, from a read without a snapshot. */
const seen = (
	status: number,
	rest: Partial<Observation> = {},
): Observation => ({
	status,
	hasData: true,
	readOnly: true,
	...rest,
});

describe("Verdict.judge", () => {
	it.each([
		[Expectation.Allow, 200, "Passed"],
		[Expectation.Allow, 204, "Passed"],
		[Expectation.Allow, 403, "AccessBlocked"],
		[Expectation.Allow, 500, "Unexpected"],
		[Expectation.Deny, 403, "Passed"],
		[Expectation.Deny, 404, "Passed"],
		[Expectation.Deny, 200, "AccessLeaked"],
		[Expectation.Deny, 500, "Unexpected"],
		[Expectation.Allow, 401, "Unauthenticated"],
		[Expectation.Deny, 401, "Unauthenticated"],
	] as const)("%s with %i is %s", (expected, status, kind) => {
		expect(Verdict.judge(expected, seen(status)).kind).toBe(kind);
	});

	it("honors a custom status policy", () => {
		const policy = { allow: [200], deny: [403] };
		expect(Verdict.judge(Expectation.Deny, seen(404), policy).kind).toBe(
			"Unexpected",
		);
	});

	it("reports 2xx on a denied scenario as a leak even when allow is empty", () => {
		const policy = { allow: [], deny: [404] };
		expect(Verdict.judge(Expectation.Deny, seen(200), policy)).toMatchObject({
			kind: "AccessLeaked",
			reason: "data",
		});
	});
});

describe("Verdict.judge on a denied scenario that answered 2xx", () => {
	const deny = (observation: Observation) =>
		Verdict.judge(Expectation.Deny, observation);

	it("passes a read that returned no data", () => {
		expect(deny(seen(200, { hasData: false }))).toEqual({
			kind: "Passed",
			status: 200,
			via: "emptyResponse",
		});
	});

	it("fails a read that returned data, with a preview of the body", () => {
		expect(deny(seen(200, { bodyPreview: '[{"secret":1}]' }))).toMatchObject({
			kind: "AccessLeaked",
			reason: "data",
			bodyPreview: '[{"secret":1}]',
		});
	});

	it("passes a write with no data when the snapshot shows no change", () => {
		const write = seen(200, { hasData: false, readOnly: false, changes: [] });
		expect(deny(write).kind).toBe("Passed");
	});

	it("fails a write with no data when there is no snapshot to check", () => {
		const write = seen(204, { hasData: false, readOnly: false });
		expect(deny(write)).toMatchObject({
			kind: "AccessLeaked",
			reason: "unverifiedWrite",
		});
	});

	it("fails a write that changed state, whatever the body", () => {
		const changes = [{ path: "amount", before: 1, after: 2 }];
		const write = seen(200, { hasData: false, readOnly: false, changes });
		expect(deny(write)).toMatchObject({
			kind: "AccessLeaked",
			reason: "stateChanged",
			changes,
		});
	});
});
