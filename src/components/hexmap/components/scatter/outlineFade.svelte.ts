import { easeCubicInOut } from "d3";
import { OUTLINE_FADE_OUT_MS } from "./constants.js";

// Songs that just stopped being outlined (e.g. a slide's highlighted songs on
// the next slide), each easing from 1 to 0 so its marker shrinks back to a
// plain dot and its label fades, instead of both vanishing at once. Calls
// onFrame each step. Not reactive.
export const createOutlineFade = (input: {
	readonly outlinedSongKeys: ReadonlySet<string> | null;
	onFrame: () => void;
}) => {
	let previous: ReadonlySet<string> = new Set();
	const startedAt = new Map<string, number>();
	let current: ReadonlyMap<string, number> = new Map();

	$effect(() => {
		const outlined = input.outlinedSongKeys ?? new Set<string>();
		const now = performance.now();
		for (const songKey of previous) {
			if (!outlined.has(songKey)) startedAt.set(songKey, now);
		}
		for (const songKey of outlined) startedAt.delete(songKey);
		previous = outlined;
		if (startedAt.size === 0) {
			current = new Map();
			return;
		}

		let frame = 0;
		const step = () => {
			const stepNow = performance.now();
			const fading = new Map<string, number>();
			for (const [songKey, start] of startedAt) {
				const progress = (stepNow - start) / OUTLINE_FADE_OUT_MS;
				if (progress >= 1) startedAt.delete(songKey);
				else fading.set(songKey, 1 - easeCubicInOut(progress));
			}
			current = fading;
			input.onFrame();
			if (startedAt.size > 0) frame = requestAnimationFrame(step);
		};
		// Started on the next frame so onFrame's reads aren't tracked here.
		frame = requestAnimationFrame(step);
		return () => cancelAnimationFrame(frame);
	});

	return {
		// Each fading song's remaining outline, 1 (just let go) to 0.
		get current(): ReadonlyMap<string, number> {
			return current;
		}
	};
};
