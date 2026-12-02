export const Expectation = {
	Allow: "allow",
	Deny: "deny",
} as const;

export type Expectation = (typeof Expectation)[keyof typeof Expectation];

export type PolicyResult = boolean | Expectation;

export const toExpectation = (result: PolicyResult): Expectation => {
	if (result === true) return Expectation.Allow;
	if (result === false) return Expectation.Deny;
	return result;
};
