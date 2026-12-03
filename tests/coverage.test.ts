import { describe, expect, it } from "vitest";
import { Coverage } from "../src/report/coverage";
import { Expectation } from "../src/scenario/expectation";

const counts = { actors: 2, resources: 2, actions: 1, generated: 4 };

describe("Coverage", () => {
	it("summarizes passes and failures per expectation", () => {
		const report = Coverage.summarize(counts, [
			{
				label: "a",
				expected: Expectation.Allow,
				verdict: { kind: "Passed", status: 200, via: "status" },
			},
			{
				label: "b",
				expected: Expectation.Deny,
				verdict: {
					kind: "AccessLeaked",
					status: 200,
					reason: "data",
					changes: [],
				},
			},
		]);
		expect(report.executed).toBe(2);
		expect(report.allowed).toEqual({ passed: 1, failed: 0 });
		expect(report.denied).toEqual({ passed: 0, failed: 1 });
		expect(report.failures.map((f) => f.label)).toEqual(["b"]);
	});

	it("formats executed / generated as a percentage", () => {
		const text = Coverage.format(Coverage.summarize(counts, []));
		expect(text).toContain("0 / 4 (0%)");
	});

	it("reports success when nothing failed", () => {
		const report = Coverage.summarize({ ...counts, generated: 1 }, [
			{
				label: "a",
				expected: Expectation.Deny,
				verdict: { kind: "Passed", status: 403, via: "status" },
			},
		]);
		expect(Coverage.format(report)).toContain("No unauthorized access");
	});

	it("counts denied scenarios that passed with an empty 2xx response", () => {
		const report = Coverage.summarize({ ...counts, generated: 1 }, [
			{
				label: "a",
				expected: Expectation.Deny,
				verdict: { kind: "Passed", status: 200, via: "emptyResponse" },
			},
		]);
		expect(report.emptyResponses).toBe(1);
		expect(Coverage.format(report)).toContain(
			"Passed: 1 (1 answered 2xx with no data and no change)",
		);
	});
});
