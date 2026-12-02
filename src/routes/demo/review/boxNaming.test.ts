import { describe, expect, it } from "vitest";
import { boxAt, nameBox } from "./boxNaming.js";

describe("nameBox", () => {
	it("names a box by the unit its chords repeat", () => {
		expect(
			nameBox(["I", "vi", "IV", "V", "I", "vi", "IV", "V"], "major")
		).toEqual({
			unit: ["I", "vi", "IV", "V"],
			repeatCount: 2
		});
	});

	it("prefers a core progression made of the shortest unit repeated", () => {
		// I-V on its own isn't a core; I-V-I-V is.
		expect(
			nameBox(["I", "V", "I", "V", "I", "V", "I", "V"], "major").unit
		).toEqual(["I", "V", "I", "V"]);
	});

	it("uses the whole run when nothing repeats", () => {
		expect(nameBox(["I", "iii", "IV", "ii"], "major")).toEqual({
			unit: ["I", "iii", "IV", "ii"],
			repeatCount: 1
		});
	});
});

describe("boxAt", () => {
	it("renames a box from what's inside it after it moves", () => {
		const tokens = ["I", "vi", "IV", "V", "vi", "IV", "I", "V"];
		expect(boxAt(tokens, "major", 0, 4).unit).toEqual(["I", "vi", "IV", "V"]);
		expect(boxAt(tokens, "major", 4, 4).unit).toEqual(["vi", "IV", "I", "V"]);
		expect(boxAt(tokens, "major", 4, 4)).not.toHaveProperty("coreName");
	});
});
