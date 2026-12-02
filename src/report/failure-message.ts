import { StateChange } from "../judge/state-change";
import type { Verdict } from "../judge/verdict";
import type { HttpRequest } from "../scenario/action";
import type { Actor } from "../scenario/actor";
import { Expectation } from "../scenario/expectation";
import type { Resource } from "../scenario/resource";
import type { Scenario } from "../scenario/scenario";

const describeVerdict = (verdict: Exclude<Verdict, { kind: "Passed" }>) => {
	switch (verdict.kind) {
		case "AccessLeaked":
			return "Possible BOLA vulnerability";
		case "AccessBlocked":
			return "Legitimate access was blocked";
		case "Unauthenticated":
			return "401 means authentication failed; check the actor's credentials";
		case "Unexpected":
			return "Status is neither an allowed nor a denied status";
		case "StateChanged":
			return [
				"Request was denied, but the resource state changed:",
				...verdict.changes.map((change) => `  ${StateChange.format(change)}`),
			].join("\n");
		default:
			return assertNever(verdict);
	}
};

const headline = (verdict: Exclude<Verdict, { kind: "Passed" }>): string => {
	if (verdict.kind === "AccessLeaked") return "BOLA detected";
	if (verdict.kind === "StateChanged") return "Denied operation changed state";
	return "Authorization failed";
};

const assertNever = (value: never): never => {
	throw new Error(`Unexpected value: ${JSON.stringify(value)}`);
};

export const formatFailure = <
	A extends Actor,
	R extends Resource,
	Act extends string,
>(
	scenario: Scenario<A, R, Act>,
	verdict: Exclude<Verdict, { kind: "Passed" }>,
	request?: HttpRequest,
): string =>
	[
		headline(verdict),
		"",
		`Actor:    ${scenario.actorName}`,
		`Resource: ${scenario.resourceName}`,
		`Action:   ${scenario.action}`,
		...(request ? [`Request:  ${request.method} ${request.path}`] : []),
		`Expected: ${scenario.expected === Expectation.Allow ? "Allow" : "Deny"}`,
		`Actual:   ${verdict.status}`,
		"",
		describeVerdict(verdict),
	].join("\n");
