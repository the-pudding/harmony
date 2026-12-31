import { untrack } from "svelte";
import { COLORS_AFTER_MOVE_FADE_MS } from "./constants.js";
import { createFade } from "./fade.svelte.js";

// The clusters in color, by name; null is all of them.
type ColoredNames = readonly string[] | null;

const sameNames = (a: ColoredNames, b: ColoredNames): boolean =>
	a === b ||
	(a !== null &&
		b !== null &&
		a.length === b.length &&
		a.every((name, i) => name === b[i]));

// Which clusters the map draws in color. They change at once, or with waits,
// once the map is at rest: until then the last ones stay, and then the colors
// crossfade. Create it after the camera, whose effects have to start a new
// scene's move before this one checks that the map is at rest.
export const createRecolor = (input: {
	readonly names: ColoredNames;
	readonly waits: boolean;
	readonly atRest: boolean;
	onFrame: () => void;
}) => {
	let shown = $state.raw(untrack(() => input.names));
	// The names being faded away from, while a crossfade runs.
	let outgoing = $state.raw<{ names: ColoredNames } | null>(null);
	const pending = $derived(!sameNames(input.names, shown));

	// Before the map redraws, so it never paints the last scene's colors.
	$effect.pre(() => {
		if (!pending || input.waits) return;
		shown = input.names;
		outgoing = null;
	});
	$effect(() => {
		if (!pending || !input.waits || !input.atRest) return;
		outgoing = { names: untrack(() => shown) };
		shown = input.names;
	});

	const fade = createFade({
		get target() {
			return outgoing === null ? 0 : 1;
		},
		riseMs: COLORS_AFTER_MOVE_FADE_MS,
		fallMs: 0,
		onFrame: () => {
			if (fade.current === 1) outgoing = null;
			input.onFrame();
		}
	});

	return {
		get names(): ColoredNames {
			return shown;
		},
		get outgoing(): { names: ColoredNames } | null {
			return outgoing;
		},
		// 0 (outgoing's colors) to 1 (names'); not reactive.
		get progress(): number {
			return fade.current;
		},
		// Waiting for the map to rest, or crossfading.
		get running(): boolean {
			return pending || outgoing !== null;
		}
	};
};
