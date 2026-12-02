import { describe, expect, it } from "vitest";
import { Verdict } from "../src/judge/verdict";
import { Expectation } from "../src/scenario/expectation";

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
		expect(Verdict.judge(expected, status).kind).toBe(kind);
	});

	it("honors a custom status policy", () => {
		const policy = { allow: [200], deny: [403] };
		expect(Verdict.judge(Expectation.Deny, 404, policy).kind).toBe(
			"Unexpected",
		);
	});
});
