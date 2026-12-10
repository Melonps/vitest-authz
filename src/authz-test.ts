import { afterAll, describe, it } from "vitest";
import { ResponseData } from "./judge/response-data.js";
import { StateChange } from "./judge/state-change.js";
import {
	defaultStatusPolicy,
	type StatusPolicy,
	Verdict,
} from "./judge/verdict.js";
import { Coverage, type ScenarioResult } from "./report/coverage.js";
import { formatFailure } from "./report/failure-message.js";
import {
	Action,
	type ActionDefinition,
	defaultParams,
	type HttpRequest,
	type PathParams,
	type RequestTarget,
} from "./scenario/action.js";
import type { Actor } from "./scenario/actor.js";
import type { Resource } from "./scenario/resource.js";
import {
	type PolicyFn,
	Scenario,
	type ScenarioInput,
} from "./scenario/scenario.js";

type CommonOptions<
	A extends Actor,
	R extends Resource,
	Act extends string,
> = Readonly<{
	name?: string;
	actors: Readonly<Record<string, A>>;
	resources: Readonly<Record<string, R>>;
	policy: PolicyFn<A, R, Act>;
	/** Runs before each scenario, e.g. to reset fixtures. */
	setup?: (input: ScenarioInput<A, R, Act>) => void | Promise<void>;
	/**
	 * Reads the resource's current state. When given, denied scenarios fail
	 * if the state differs before and after the request.
	 */
	snapshot?: (input: ScenarioInput<A, R, Act>) => unknown;
	scenarios?: Readonly<{
		include?: (input: ScenarioInput<A, R, Act>) => boolean;
	}>;
	expectedStatus?: StatusPolicy;
}>;

/** Actions declared as HTTP requests; the library sends them through `app`. */
export type DeclarativeOptions<
	A extends Actor,
	R extends Resource,
	Act extends string,
> = CommonOptions<A, R, Act> &
	Readonly<{
		app: RequestTarget;
		actions: Readonly<Record<Act, ActionDefinition<A, R>>>;
		/** Fills `:name` path segments. Defaults to `{ id: resource.id }`. */
		params?: (input: ScenarioInput<A, R, string>) => PathParams;
		request?: never;
	}>;

/** Escape hatch: actions are names and `request` sends each one. */
export type CustomRequestOptions<
	A extends Actor,
	R extends Resource,
	Act extends string,
> = CommonOptions<A, R, Act> &
	Readonly<{
		actions: ReadonlyArray<Act>;
		request: (input: ScenarioInput<A, R, Act>) => Response | Promise<Response>;
		app?: never;
		params?: never;
	}>;

export type AuthzTestOptions<
	A extends Actor,
	R extends Resource,
	Act extends string,
> = DeclarativeOptions<A, R, Act> | CustomRequestOptions<A, R, Act>;

const READ_ONLY: ReadonlySet<string> = new Set(["GET", "HEAD", "OPTIONS"]);

type Sent = Readonly<{ response: Response; request?: HttpRequest }>;

type Transport<
	A extends Actor,
	R extends Resource,
	Act extends string,
> = Readonly<{
	actions: ReadonlyArray<Act>;
	send: (input: ScenarioInput<A, R, Act>) => Promise<Sent>;
}>;

const keysOf = <K extends string>(record: Readonly<Record<K, unknown>>) =>
	Object.keys(record).filter((key): key is K => Object.hasOwn(record, key));

const transportOf = <A extends Actor, R extends Resource, Act extends string>(
	options: AuthzTestOptions<A, R, Act>,
): Transport<A, R, Act> => {
	if (options.request) {
		const request = options.request;
		return {
			actions: options.actions,
			send: async (input) => ({ response: await request(input) }),
		};
	}
	const { app, actions } = options;
	const params = options.params ?? defaultParams;
	return {
		actions: keysOf(actions),
		send: async (input) => {
			const request = Action.toRequest(actions[input.action], input, params);
			return {
				request,
				response: await app.request(request.path, request.init),
			};
		},
	};
};

export const authzTest = <
	A extends Actor,
	R extends Resource,
	Act extends string,
>(
	options: AuthzTestOptions<A, R, Act>,
): void => {
	const transport = transportOf(options);
	const scenarios = Scenario.generate({
		actors: options.actors,
		resources: options.resources,
		actions: transport.actions,
		policy: options.policy,
		include: options.scenarios?.include,
	});
	const statusPolicy = options.expectedStatus ?? defaultStatusPolicy;

	const name = options.name ?? "authz";
	const results: ScenarioResult[] = [];

	describe(name, () => {
		afterAll(() => {
			const report = Coverage.summarize(
				{
					actors: Object.keys(options.actors).length,
					resources: Object.keys(options.resources).length,
					actions: transport.actions.length,
					generated: scenarios.length,
				},
				results,
			);
			console.log(`\n${Coverage.format(report, name)}\n`);
		});

		for (const scenario of scenarios) {
			const label = `${scenario.actorName} → ${scenario.resourceName} → ${scenario.action}`;
			it(`${label} (${scenario.expected})`, async () => {
				const input = {
					actor: scenario.actor,
					resource: scenario.resource,
					action: scenario.action,
				};
				await options.setup?.(input);
				const snapshot = options.snapshot;
				const before = snapshot
					? StateChange.capture(await snapshot(input))
					: undefined;
				const { response, request } = await transport.send(input);
				const body = await response.text();
				const changes = snapshot
					? StateChange.detect(
							before,
							StateChange.capture(await snapshot(input)),
						)
					: undefined;
				const verdict = Verdict.judge(
					scenario.expected,
					{
						status: response.status,
						hasData: ResponseData.inText(body),
						readOnly: request ? READ_ONLY.has(request.method) : false,
						changes,
						bodyPreview: ResponseData.preview(body),
					},
					statusPolicy,
				);
				results.push({ label, expected: scenario.expected, verdict });
				if (verdict.kind !== "Passed") {
					throw new Error(formatFailure(scenario, verdict, request));
				}
			});
		}
	});
};
