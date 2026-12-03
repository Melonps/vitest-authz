import { describe, expect, it } from "vitest";
import { ResponseData } from "../src/judge/response-data";

describe("ResponseData.inText", () => {
	it.each([
		"",
		"  ",
		"[]",
		"null",
		"{}",
		'{"ok":true}',
		'{"items":[],"total":0}',
		'{"data":null,"error":""}',
	])("%j carries no data", (text) => {
		expect(ResponseData.inText(text)).toBe(false);
	});

	it.each([
		'[{"id":"x"}]',
		'{"amount":123}',
		'"secret"',
		"<html>secret</html>",
		'{"items":[{"title":"b"}],"total":1}',
	])("%j carries data", (text) => {
		expect(ResponseData.inText(text)).toBe(true);
	});
});
