// The decade labels under the x axis of the charts laid out over time
// (progressionOverTime's columns, effectiveProgressionsByDecade's bars), so
// they read alike: "60s" … "2000s" ("00s" on phones), larger when lit.
import type { Guide } from "./types.js";

export const DECADE_LENGTH = 10;

// Room in px, inside the frame, under the plot for the decade labels.
export const DECADE_FOOTER_PX = 36;

// "80s" in the 1900s; "2000s" after, as "00s" reads oddly, except where
// there's no room for it and its neighbors in full.
export const decadeName = (decade: number, short = false) =>
	short || decade < 2000 ? `${String(decade).slice(2)}s` : `${decade}s`;

// A decade's label centered at x (0–1 across the frame) in the footer.
export const decadeLabel = (
	decade: number,
	{
		x,
		frameHeight,
		phone,
		lit = false,
		id
	}: {
		x: number;
		frameHeight: number;
		phone: boolean;
		lit?: boolean;
		id?: string;
	}
): Extract<Guide, { kind: "label" }> => ({
	kind: "label",
	...(id && { id }),
	text: decadeName(decade, phone),
	x,
	y: DECADE_FOOTER_PX / 2 / frameHeight,
	align: "center",
	size: lit ? (phone ? "large" : "xlarge") : phone ? "medium" : "large",
	...(lit && { color: LIT_DECADE_COLOR, weight: "bold" as const })
});

const LIT_DECADE_COLOR = "#f4f4f5";
