import { Verdict } from "../judge/verdict.js";
import { Expectation } from "../scenario/expectation.js";

export type ScenarioResult = Readonly<{
	label: string;
	expected: Expectation;
	verdict: Verdict;
}>;

export type CoverageReport = Readonly<{
	actors: number;
	resources: number;
	actions: number;
	generated: number;
	executed: number;
	allowed: Readonly<{ passed: number; failed: number }>;
	denied: Readonly<{ passed: number; failed: number }>;
	/** Denied scenarios that passed with an empty 2xx response. */
	emptyResponses: number;
	failures: ReadonlyArray<ScenarioResult>;
}>;

type Counts = Readonly<{
	actors: number;
	resources: number;
	actions: number;
	generated: number;
}>;

const tally = (
	results: ReadonlyArray<ScenarioResult>,
	expected: Expectation,
) => {
	const matching = results.filter((result) => result.expected === expected);
	const passed = matching.filter((result) => Verdict.isPassed(result.verdict));
	return { passed: passed.length, failed: matching.length - passed.length };
};

const percentage = (executed: number, generated: number): string =>
	generated === 0 ? "0" : ((executed / generated) * 100).toFixed(0);

const RULE = "──────────────────────────────────────";

export const Coverage = {
	summarize: (
		counts: Counts,
		results: ReadonlyArray<ScenarioResult>,
	): CoverageReport => ({
		...counts,
		executed: results.length,
		allowed: tally(results, Expectation.Allow),
		denied: tally(results, Expectation.Deny),
		emptyResponses: results.filter(
			({ verdict }) =>
				Verdict.isPassed(verdict) && verdict.via === "emptyResponse",
		).length,
		failures: results.filter((result) => !Verdict.isPassed(result.verdict)),
	}),

	format: (report: CoverageReport, name = "authz"): string => {
		const failed = report.allowed.failed + report.denied.failed;
		return [
			`vitest-authz: ${name}`,
			"",
			"Authorization Coverage",
			RULE,
			"",
			`Actors:      ${report.actors}`,
			`Resources:   ${report.resources}`,
			`Actions:     ${report.actions}`,
			`Scenarios:   ${report.generated}`,
			"",
			"Allowed:",
			`  Passed: ${report.allowed.passed}`,
			`  Failed: ${report.allowed.failed}`,
			"",
			"Denied:",
			`  Passed: ${report.denied.passed}${
				report.emptyResponses > 0
					? ` (${report.emptyResponses} answered 2xx with no data and no change)`
					: ""
			}`,
			`  Failed: ${report.denied.failed}`,
			"",
			"Coverage:",
			`  ${report.executed} / ${report.generated} (${percentage(report.executed, report.generated)}%)`,
			"",
			failed === 0
				? "✓ No unauthorized access detected"
				: [
						`Failed scenarios: ${failed}`,
						...report.failures.map(
							(failure) =>
								`  ✗ ${failure.label} (${failure.verdict.kind}, ${failure.verdict.status})`,
						),
					].join("\n"),
		].join("\n");
	},
} as const;
