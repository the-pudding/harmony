// Token-level before/after diff (longest common subsequence), for showing
// what a chord edit changed.
export type DiffToken = { token: string; kind: "same" | "removed" | "added" };

export const diffTokens = (before: string[], after: string[]): DiffToken[] => {
	const rows = before.length;
	const cols = after.length;
	const lcs = Array.from({ length: rows + 1 }, () =>
		new Array<number>(cols + 1).fill(0)
	);
	for (let i = rows - 1; i >= 0; i--) {
		for (let j = cols - 1; j >= 0; j--) {
			lcs[i][j] =
				before[i] === after[j]
					? lcs[i + 1][j + 1] + 1
					: Math.max(lcs[i + 1][j], lcs[i][j + 1]);
		}
	}
	const out: DiffToken[] = [];
	let i = 0;
	let j = 0;
	while (i < rows && j < cols) {
		if (before[i] === after[j]) {
			out.push({ token: before[i], kind: "same" });
			i++;
			j++;
		} else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
			out.push({ token: before[i++], kind: "removed" });
		} else {
			out.push({ token: after[j++], kind: "added" });
		}
	}
	while (i < rows) out.push({ token: before[i++], kind: "removed" });
	while (j < cols) out.push({ token: after[j++], kind: "added" });
	return out;
};

type DiffSection = {
	name: string;
	key: string;
	scale: string;
	romanTokens: string[];
};

export type SectionDiff = {
	name: string;
	status: "same" | "changed" | "added" | "removed";
	keyChange?: { before: string; after: string };
	tokens: DiffToken[];
};

// Pairs sections by name (in order, so a second "Chorus" pairs with the
// second "Chorus"), then diffs each pair's chords.
export const diffSections = (
	before: DiffSection[],
	after: DiffSection[]
): SectionDiff[] => {
	const unused = [...before.keys()];
	const takeBefore = (name: string): DiffSection | undefined => {
		const position = unused.findIndex((index) => before[index].name === name);
		if (position === -1) return undefined;
		const [index] = unused.splice(position, 1);
		return before[index];
	};
	const paired: SectionDiff[] = after.map((section) => {
		const old = takeBefore(section.name);
		if (!old)
			return {
				name: section.name,
				status: "added",
				tokens: section.romanTokens.map((token) => ({ token, kind: "added" }))
			};
		const tokens = diffTokens(old.romanTokens, section.romanTokens);
		const oldKey = `${old.key} ${old.scale}`;
		const newKey = `${section.key} ${section.scale}`;
		const changed = tokens.some((t) => t.kind !== "same") || oldKey !== newKey;
		return {
			name: section.name,
			status: changed ? "changed" : "same",
			...(oldKey !== newKey
				? { keyChange: { before: oldKey, after: newKey } }
				: {}),
			tokens
		};
	});
	const removed: SectionDiff[] = unused.map((index) => ({
		name: before[index].name,
		status: "removed",
		tokens: before[index].romanTokens.map((token) => ({
			token,
			kind: "removed"
		}))
	}));
	return [...paired, ...removed];
};
