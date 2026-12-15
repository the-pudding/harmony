import { describe, expect, it } from "vitest";
import { withApostrophes } from "./songTitle.js";

describe("withApostrophes", () => {
	it("puts back the apostrophes the song key marks", () => {
		expect(
			withApostrophes("Dont Stop Believin", "journey__don-t-stop-believin")
		).toBe("Don't Stop Believin");
		expect(withApostrophes("Im Yours", "jason-mraz__i-m-yours")).toBe(
			"I'm Yours"
		);
		expect(
			withApostrophes(
				"Thats The Way Ive Always Heard It Should Be",
				"carly-simon__that-s-the-way-i-ve-always-heard-it-should-be"
			)
		).toBe("That's The Way I've Always Heard It Should Be");
		expect(withApostrophes("5 OClock", "t-pain__5-o-clock")).toBe("5 O'Clock");
	});

	it("leaves initials alone", () => {
		expect(withApostrophes("3 Am Eternal", "the-klf__3-a-m-eternal")).toBe(
			"3 Am Eternal"
		);
	});

	it("leaves titles that already have them, or never had them", () => {
		expect(
			withApostrophes("Don't Stop Believin'", "journey__don-t-stop-believin")
		).toBe("Don't Stop Believin'");
		expect(withApostrophes("Its Over", "roy-orbison__its-over")).toBe(
			"Its Over"
		);
	});
});
