export const hasData = (value: unknown): boolean => {
	if (typeof value === "string") return value.length > 0;
	if (typeof value === "number") return value !== 0;
	if (Array.isArray(value)) return value.some(hasData);
	if (typeof value === "object" && value !== null) {
		return Object.values(value).some(hasData);
	}
	return false;
};

export const ResponseData = {
	inText: (text: string): boolean => {
		const trimmed = text.trim();
		if (trimmed === "") return false;
		try {
			return hasData(JSON.parse(trimmed));
		} catch {
			return true;
		}
	},

	preview: (text: string, max = 200): string =>
		text.length > max ? `${text.slice(0, max)}…` : text,
} as const;
