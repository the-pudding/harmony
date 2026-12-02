// Holds a slide's text back until everything else on the page has come to
// rest: the map (moving) and any CSS or Svelte animations in the stage.

// Nothing may move for this long first, so a chain of animations with small
// gaps counts as one.
const QUIET_MS = 150;
// Shown by now whatever is still moving, so it can't get stuck. Time spent
// watching a video doesn't count.
const MAX_WAIT_MS = 10000;

// When the last animation that only JS knows about (e.g. a Tween) ends.
let heldUntilMs = 0;
export const holdTextFor = (durationMs: number) => {
	heldUntilMs = Math.max(heldUntilMs, performance.now() + durationMs);
};

// Running or about to, and not an endless loop (e.g. a pulse).
const isAnimating = (el: Element): boolean =>
	el
		.getAnimations({ subtree: true })
		.some(
			(animation) =>
				animation.playState === "running" &&
				Number.isFinite(Number(animation.effect?.getComputedTiming().endTime))
		);

export const createTextGate = (input: {
	// Something the reader is watching, however long it takes.
	readonly watching: boolean;
	readonly moving: boolean;
	readonly stageEl: Element | null | undefined;
}) => {
	let open = $state(true);
	let frame = 0;

	// Closes the gate until things next come to rest.
	const restart = () => {
		cancelAnimationFrame(frame);
		open = false;
		heldUntilMs = 0;
		let startedAt = performance.now();
		let movedAt = startedAt;
		const check = () => {
			const now = performance.now();
			if (input.watching) startedAt = now;
			if (
				input.watching ||
				input.moving ||
				now < heldUntilMs ||
				(input.stageEl && isAnimating(input.stageEl))
			) {
				movedAt = now;
			}
			if (now - movedAt >= QUIET_MS || now - startedAt >= MAX_WAIT_MS) {
				open = true;
				return;
			}
			frame = requestAnimationFrame(check);
		};
		frame = requestAnimationFrame(check);
	};

	const release = () => {
		cancelAnimationFrame(frame);
		open = true;
	};

	$effect(() => () => cancelAnimationFrame(frame));

	return {
		get open(): boolean {
			return open;
		},
		restart,
		release
	};
};
