import type { Actor } from "./actor.js";
import type { Resource } from "./resource.js";
import type { ScenarioInput } from "./scenario.js";

export type HttpMethod =
	| "GET"
	| "HEAD"
	| "OPTIONS"
	| "POST"
	| "PUT"
	| "PATCH"
	| "DELETE";

export type PathParams = Readonly<Record<string, string>>;

/** A value that is serialized with JSON.stringify. */
export type JsonBody =
	| string
	| number
	| boolean
	| null
	| ReadonlyArray<unknown>
	| Readonly<Record<string, unknown>>;

type FromInput<A extends Actor, R extends Resource, T> =
	| T
	| ((input: ScenarioInput<A, R, string>) => T);

export type ActionDefinition<A extends Actor, R extends Resource> = Readonly<{
	method: HttpMethod;
	/** Path template such as `/tasks/:id`; `:name` segments are filled from params. */
	path: string;
	/** Sent as JSON. A function receives the scenario to build a per-case body. */
	body?: FromInput<A, R, JsonBody>;
	headers?: FromInput<A, R, Readonly<Record<string, string>>>;
	/** Overrides the suite-level params for this action. */
	params?: (input: ScenarioInput<A, R, string>) => PathParams;
}>;

/** Anything with Hono's `app.request(path, init)` shape. */
export type RequestTarget = Readonly<{
	request: (path: string, init: RequestInit) => Response | Promise<Response>;
}>;

export type HttpRequest = Readonly<{
	method: HttpMethod;
	path: string;
	init: RequestInit;
}>;

const PARAM = /:([A-Za-z_][A-Za-z0-9_]*)/g;

const isBuilder = <A extends Actor, R extends Resource, T>(
	value: FromInput<A, R, T>,
): value is (input: ScenarioInput<A, R, string>) => T =>
	typeof value === "function";

const resolve = <A extends Actor, R extends Resource, T>(
	value: FromInput<A, R, T>,
	input: ScenarioInput<A, R, string>,
): T => (isBuilder(value) ? value(input) : value);

export const defaultParams = ({
	resource,
}: Readonly<{ resource: Resource }>): PathParams => ({ id: resource.id });

export const Action = {
	fillPath: (template: string, params: PathParams): string =>
		template.replace(PARAM, (_, name: string) => {
			const value = params[name];
			if (value === undefined) {
				throw new Error(
					`vitest-authz: no value for path param ":${name}" in "${template}". ` +
						"Provide it with `params`.",
				);
			}
			return encodeURIComponent(value);
		}),

	toRequest: <A extends Actor, R extends Resource>(
		definition: ActionDefinition<A, R>,
		input: ScenarioInput<A, R, string>,
		params: (input: ScenarioInput<A, R, string>) => PathParams,
	): HttpRequest => {
		const path = Action.fillPath(
			definition.path,
			(definition.params ?? params)(input),
		);
		const body =
			definition.body === undefined
				? undefined
				: JSON.stringify(resolve(definition.body, input));
		const headers = {
			...(body === undefined ? {} : { "Content-Type": "application/json" }),
			...(definition.headers ? resolve(definition.headers, input) : {}),
			...input.actor.headers,
		};
		return {
			method: definition.method,
			path,
			init: { method: definition.method, headers, body },
		};
	},
} as const;
