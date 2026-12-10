import { StateChange } from "../judge/state-change.js";
import type { AccessLeaked, Verdict } from "../judge/verdict.js";
import type { HttpRequest } from "../scenario/action.js";
import type { Actor } from "../scenario/actor.js";
import { Expectation } from "../scenario/expectation.js";
import type { Resource } from "../scenario/resource.js";
import type { Scenario } from "../scenario/scenario.js";

const formatChanges = (changes: ReadonlyArray<StateChange>) =>
	changes.map((change) => `  ${StateChange.format(change)}`);

const describeLeak = (verdict: AccessLeaked): string => {
	switch (verdict.reason) {
		case "stateChanged":
			return [
				"The request should have been denied, but it succeeded and changed the resource:",
				...formatChanges(verdict.changes),
			].join("\n");
		case "data":
			return [
				"The request should have been denied, but the response returned data:",
				`  ${verdict.bodyPreview ?? ""}`,
			].join("\n");
		case "unverifiedWrite":
			return [
				"A write that should have been denied answered 2xx with no data in the body.",
				"Without `snapshot`, vitest-authz cannot tell whether it changed anything.",
				"Pass `snapshot` to check the resource; an unchanged resource then passes.",
			].join("\n");
		default:
			return assertNever(verdict.reason);
	}
};

const describeVerdict = (verdict: Exclude<Verdict, { kind: "Passed" }>) => {
	switch (verdict.kind) {
		case "AccessLeaked":
			return describeLeak(verdict);
		case "AccessBlocked":
			return "Legitimate access was blocked";
		case "Unauthenticated":
			return "401 means authentication failed; check the actor's credentials";
		case "Unexpected":
			return "Status is neither an allowed nor a denied status";
		case "StateChanged":
			return [
				"Request was denied, but the resource state changed:",
				...formatChanges(verdict.changes),
			].join("\n");
		default:
			return assertNever(verdict);
	}
};

const headline = (verdict: Exclude<Verdict, { kind: "Passed" }>): string => {
	if (verdict.kind === "AccessLeaked") {
		return verdict.reason === "unverifiedWrite"
			? "Possible BOLA (unverified write)"
			: "BOLA detected";
	}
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
