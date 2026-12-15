// Song titles from Ultimate Guitar come without apostrophes ("Dont Stop
// Believin", "Im Yours"), but the song's key still marks where each one was:
// "don-t", "i-m". The data keeps the bare titles; whatever shows a title
// puts them back with withApostrophes (the snapshot and song loaders do, so
// everything drawn from them gets them).

// What follows the apostrophe in a contraction or possessive.
const ENDINGS = new Set(["t", "s", "m", "d", "ll", "re", "ve"]);

// Each "stem-ending" pair in the key's title half ("don-t") restores the
// apostrophe in the title's matching word ("Dont" → "Don't"). Stems are whole
// words, or "i" ("i-m" → "I'm"); other single letters are initials, as in
// "3-a-m-eternal". Titles that already have them are left as they are.
export const withApostrophes = (title: string, songKey: string): string => {
	const tokens = (songKey.split("__")[1] ?? "").split("-");
	let restored = title;
	for (let i = 0; i + 1 < tokens.length; i++) {
		const stem = tokens[i];
		const ending = tokens[i + 1];
		const isContraction =
			(ENDINGS.has(ending) && /^([a-z]{2,}|i)$/.test(stem)) ||
			(stem === "o" && ending === "clock");
		if (!isContraction) continue;
		restored = restored.replace(
			new RegExp(`\\b(${stem})(${ending})\\b`, "gi"),
			"$1'$2"
		);
	}
	return restored;
};
