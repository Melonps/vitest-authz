import type { Actor } from "./actor.js";
import {
	type Expectation,
	type PolicyResult,
	toExpectation,
} from "./expectation.js";
import type { Resource } from "./resource.js";

export type ScenarioInput<
	A extends Actor,
	R extends Resource,
	Act extends string,
> = Readonly<{ actor: A; resource: R; action: Act }>;

export type Scenario<
	A extends Actor,
	R extends Resource,
	Act extends string,
> = ScenarioInput<A, R, Act> &
	Readonly<{
		actorName: string;
		resourceName: string;
		expected: Expectation;
	}>;

export type PolicyFn<
	A extends Actor,
	R extends Resource,
	Act extends string,
> = (input: ScenarioInput<A, R, Act>) => PolicyResult;

export const Scenario = {
	generate: <A extends Actor, R extends Resource, Act extends string>(
		input: Readonly<{
			actors: Readonly<Record<string, A>>;
			resources: Readonly<Record<string, R>>;
			actions: ReadonlyArray<Act>;
			policy: PolicyFn<A, R, Act>;
			include?: (input: ScenarioInput<A, R, Act>) => boolean;
		}>,
	): ReadonlyArray<Scenario<A, R, Act>> =>
		Object.entries(input.actors).flatMap(([actorName, actor]) =>
			Object.entries(input.resources).flatMap(([resourceName, resource]) =>
				input.actions
					.filter(
						(action) => input.include?.({ actor, resource, action }) ?? true,
					)
					.map((action) => ({
						actor,
						resource,
						action,
						actorName,
						resourceName,
						expected: toExpectation(input.policy({ actor, resource, action })),
					})),
			),
		),
} as const;
