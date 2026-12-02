import { untrack } from "svelte";
import { stepFade } from "./transitionMath.js";

// A value moving linearly to its target over riseMs/fallMs, calling onFrame each step.
export const createFade = (input: {
	readonly target: number;
	readonly riseMs: number;
	readonly fallMs: number;
	onFrame: () => void;
}) => {
	let current = untrack(() => input.target);
	let frame = 0;
	let settled = $state(true);

	$effect(() => {
		const target = input.target;
		cancelAnimationFrame(frame);
		settled = current === target;
		if (current === target) return;
		let last = performance.now();
		const step = () => {
			const now = performance.now();
			current = untrack(() =>
				stepFade(current, target, now - last, input.riseMs, input.fallMs)
			);
			last = now;
			input.onFrame();
			if (current !== target) frame = requestAnimationFrame(step);
			else settled = true;
		};
		frame = requestAnimationFrame(step);
	});
	$effect(() => () => cancelAnimationFrame(frame));

	return {
		get current(): number {
			return current;
		},
		// Reactive, unlike current.
		get settled(): boolean {
			return settled;
		}
	};
};
