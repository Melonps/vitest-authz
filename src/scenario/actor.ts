export type AuthHeaders = Readonly<Record<string, string>>;

export type Actor = Readonly<{
	id: string;
	role: string;
	tenantId: string;
	headers: AuthHeaders;
}>;
