import { Expectation } from "../scenario/expectation";
import type { StateChange } from "./state-change";

export type StatusPolicy = Readonly<{
	allow: ReadonlyArray<number>;
	deny: ReadonlyArray<number>;
}>;

export const defaultStatusPolicy = {
	allow: Array.from({ length: 100 }, (_, i) => 200 + i),
	deny: [403, 404],
} as const satisfies StatusPolicy;

export type Passed = Readonly<{ kind: "Passed"; status: number }>;

export type AccessLeaked = Readonly<{ kind: "AccessLeaked"; status: number }>;

export type AccessBlocked = Readonly<{ kind: "AccessBlocked"; status: number }>;

export type Unauthenticated = Readonly<{
	kind: "Unauthenticated";
	status: 401;
}>;

export type Unexpected = Readonly<{ kind: "Unexpected"; status: number }>;

/** Denied with an appropriate status, but the resource state changed anyway. */
export type StateChanged = Readonly<{
	kind: "StateChanged";
	status: number;
	changes: ReadonlyArray<StateChange>;
}>;

export type Verdict =
	| Passed
	| AccessLeaked
	| AccessBlocked
	| Unauthenticated
	| Unexpected
	| StateChanged;

export const Verdict = {
	judge: (
		expected: Expectation,
		status: number,
		policy: StatusPolicy = defaultStatusPolicy,
	): Verdict => {
		if (status === 401) return { kind: "Unauthenticated", status };
		const allowed = policy.allow.includes(status);
		const denied = policy.deny.includes(status);
		if (expected === Expectation.Allow) {
			if (allowed) return { kind: "Passed", status };
			return denied
				? { kind: "AccessBlocked", status }
				: { kind: "Unexpected", status };
		}
		if (denied) return { kind: "Passed", status };
		return allowed
			? { kind: "AccessLeaked", status }
			: { kind: "Unexpected", status };
	},

	/** A correctly denied request must leave the resource untouched. */
	withStateChanges: (
		verdict: Verdict,
		expected: Expectation,
		changes: ReadonlyArray<StateChange>,
	): Verdict =>
		verdict.kind === "Passed" &&
		expected === Expectation.Deny &&
		changes.length > 0
			? { kind: "StateChanged", status: verdict.status, changes }
			: verdict,

	isPassed: (verdict: Verdict): verdict is Passed => verdict.kind === "Passed",
} as const;
