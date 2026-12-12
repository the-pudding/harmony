import { hcl, interpolateLab } from "d3";
import { GRAYED_HEX_TOWARD_BACKGROUND } from "../constants.js";

// The share of a hex's songs that are in `set` (0 for an empty hex).
// With a prior, the share is pulled toward prior.share as if the hex had
// prior.weight more songs at that share, so a hex of one or two songs
// doesn't read as 0% or 100%.
export const binDensity = (
	songKeys: readonly string[],
	set: ReadonlySet<string>,
	prior: { share: number; weight: number } | null = null
): number => {
	if (songKeys.length === 0) return 0;
	let inSet = 0;
	for (const songKey of songKeys) {
		if (set.has(songKey)) inSet++;
	}
	if (prior === null) return inSet / songKeys.length;
	return (
		(inSet + prior.weight * prior.share) / (songKeys.length + prior.weight)
	);
};

// Maps a density (0..1) to a fill: `base` at 0, `color` at 1, blended in
// Lab between. gamma < 1 lifts the low end so sparse presence still shows.
export const createDensityFill = ({
	base,
	color,
	gamma = 1
}: {
	base: string;
	color: string;
	gamma?: number;
}): ((density: number) => string) => {
	const blend = interpolateLab(base, color);
	return (density) => {
		const clamped = Number.isFinite(density)
			? Math.min(1, Math.max(0, density))
			: 0;
		if (clamped <= 0) return base;
		if (clamped >= 1) return color;
		return blend(clamped ** gamma);
	};
};

// The gray a density of 0 draws: the theme's unmatched gray, sunk toward
// the background like the grayed clusters when only some are colored.
export const hexDensityBase = (theme: {
	readonly unmatched: string;
	readonly labelHalo: string;
}): string =>
	hcl(
		interpolateLab(
			theme.unmatched,
			theme.labelHalo
		)(GRAYED_HEX_TOWARD_BACKGROUND)
	).formatHex();
