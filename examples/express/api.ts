import { inject } from "light-my-request";
import type { RequestTarget } from "../../src";
import { app } from "./app";

/**
 * vitest-authz sends requests through `request(path, init)` and reads back a
 * fetch `Response` (Hono's `app.request()` shape). Express has no such method,
 * so this adapter injects the request into the app in memory, without opening
 * a port, and converts the result.
 */
export const api: RequestTarget = {
	request: async (path, init) => {
		const res = await inject(app, {
			method: (init.method ?? "GET") as "GET",
			url: path,
			headers: Object.fromEntries(new Headers(init.headers)),
			payload: typeof init.body === "string" ? init.body : undefined,
		});
		const noBody = [204, 205, 304].includes(res.statusCode);
		return new Response(noBody ? null : res.body, {
			status: res.statusCode,
			headers: res.headers as Record<string, string>,
		});
	},
};
