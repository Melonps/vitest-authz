import { Expectation } from "../scenario/expectation.js";
import type { StateChange } from "./state-change.js";

export type StatusPolicy = Readonly<{
	allow: ReadonlyArray<number>;
	deny: ReadonlyArray<number>;
}>;

export const defaultStatusPolicy = {
	allow: Array.from({ length: 100 }, (_, i) => 200 + i),
	deny: [403, 404],
} as const satisfies StatusPolicy;

export type Observation = Readonly<{
	status: number;
	hasData: boolean;
	readOnly: boolean;
	changes?: ReadonlyArray<StateChange>;
	bodyPreview?: string;
}>;

export type Passed = Readonly<{
	kind: "Passed";
	status: number;
	via: "status" | "emptyResponse";
}>;

export type AccessLeaked = Readonly<{
	kind: "AccessLeaked";
	status: number;
	reason: "data" | "stateChanged" | "unverifiedWrite";
	changes: ReadonlyArray<StateChange>;
	bodyPreview?: string;
}>;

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

const isSuccess = (status: number, policy: StatusPolicy) =>
	(status >= 200 && status < 300) || policy.allow.includes(status);

const hasChanged = (observation: Observation): boolean =>
	(observation.changes?.length ?? 0) > 0;

const leakReason = (
	observation: Observation,
): AccessLeaked["reason"] | undefined => {
	if (hasChanged(observation)) return "stateChanged";
	if (observation.hasData) return "data";
	const unverified = !observation.readOnly && observation.changes === undefined;
	return unverified ? "unverifiedWrite" : undefined;
};

const judgeDenied = (
	observation: Observation,
	policy: StatusPolicy,
): Verdict => {
	const { status, changes = [], bodyPreview } = observation;
	if (policy.deny.includes(status)) {
		return hasChanged(observation)
			? { kind: "StateChanged", status, changes }
			: { kind: "Passed", status, via: "status" };
	}
	if (!isSuccess(status, policy)) return { kind: "Unexpected", status };

	const reason = leakReason(observation);
	if (reason === undefined) {
		return { kind: "Passed", status, via: "emptyResponse" };
	}
	return { kind: "AccessLeaked", status, reason, changes, bodyPreview };
};

export const Verdict = {
	judge: (
		expected: Expectation,
		observation: Observation,
		policy: StatusPolicy = defaultStatusPolicy,
	): Verdict => {
		const { status } = observation;
		if (status === 401) return { kind: "Unauthenticated", status };
		if (expected === Expectation.Deny) {
			return judgeDenied(observation, policy);
		}
		if (policy.allow.includes(status)) {
			return { kind: "Passed", status, via: "status" };
		}
		return policy.deny.includes(status)
			? { kind: "AccessBlocked", status }
			: { kind: "Unexpected", status };
	},

	isPassed: (verdict: Verdict): verdict is Passed => verdict.kind === "Passed",
} as const;
