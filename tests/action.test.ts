import { describe, expect, it } from "vitest";
import { Action, defaultParams } from "../src/scenario/action";

const input = {
	actor: {
		id: "user-alice",
		role: "member",
		tenantId: "t1",
		headers: { Authorization: "Bearer alice" },
	},
	resource: { id: "task 1", ownerId: "user-bob" },
	action: "transfer",
} as const;

describe("Action.fillPath", () => {
	it("fills and encodes named params", () => {
		expect(
			Action.fillPath("/orgs/:org/tasks/:id", { org: "o1", id: "a/b" }),
		).toBe("/orgs/o1/tasks/a%2Fb");
	});

	it("fails loudly on a missing param", () => {
		expect(() => Action.fillPath("/orgs/:org", {})).toThrow(/:org/);
	});
});

describe("Action.toRequest", () => {
	it("builds a JSON request with the actor's credentials", () => {
		const request = Action.toRequest(
			{
				method: "POST",
				path: "/tasks/:id/transfer",
				body: ({ resource }) => ({ newOwnerId: resource.ownerId }),
				headers: { "X-Trace": "1" },
			},
			input,
			defaultParams,
		);
		expect(request.path).toBe("/tasks/task%201/transfer");
		expect(request.init).toEqual({
			method: "POST",
			body: JSON.stringify({ newOwnerId: "user-bob" }),
			headers: {
				"Content-Type": "application/json",
				"X-Trace": "1",
				Authorization: "Bearer alice",
			},
		});
	});

	it("sends no body or content type when body is absent", () => {
		const request = Action.toRequest(
			{ method: "GET", path: "/tasks/:id" },
			input,
			defaultParams,
		);
		expect(request.init.body).toBeUndefined();
		expect(request.init.headers).toEqual({ Authorization: "Bearer alice" });
	});

	it("prefers per-action params over suite params", () => {
		const request = Action.toRequest(
			{
				method: "GET",
				path: "/users/:userId",
				params: ({ resource }) => ({ userId: resource.ownerId }),
			},
			input,
			defaultParams,
		);
		expect(request.path).toBe("/users/user-bob");
	});
});
