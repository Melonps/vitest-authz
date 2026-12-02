import { describe, expect, it } from "vitest";
import { Expectation } from "../src/scenario/expectation";
import { Scenario } from "../src/scenario/scenario";

const member = (id: string) =>
	({ id, role: "member", tenantId: "t1", headers: {} }) as const;

const actors = { alice: member("a"), bob: member("b"), carol: member("c") };
const resources = {
	t1: { id: "1", ownerId: "a" },
	t2: { id: "2", ownerId: "b" },
	t3: { id: "3", ownerId: "c" },
};
const actions = ["read", "update", "delete"] as const;
const policy = ({
	actor,
	resource,
}: {
	actor: { id: string };
	resource: { ownerId: string };
}) => actor.id === resource.ownerId;

describe("Scenario.generate", () => {
	it("generates actors × resources × actions", () => {
		const scenarios = Scenario.generate({ actors, resources, actions, policy });
		expect(scenarios).toHaveLength(27);
		expect(
			scenarios.filter((s) => s.expected === Expectation.Allow),
		).toHaveLength(9);
	});

	it("applies include as a filter", () => {
		const scenarios = Scenario.generate({
			actors,
			resources,
			actions,
			policy,
			include: ({ action }) => action !== "delete",
		});
		expect(scenarios).toHaveLength(18);
	});

	it("accepts allow / deny strings from policy", () => {
		const scenarios = Scenario.generate({
			actors,
			resources,
			actions: ["read"],
			policy: () => "allow",
		});
		expect(scenarios.every((s) => s.expected === Expectation.Allow)).toBe(true);
	});
});
