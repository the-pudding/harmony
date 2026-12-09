<script>
	import { MediaQuery } from "svelte/reactivity";
	import Header from "$components/Header.svelte";

	let { hed, byline } = $props();

	const touch = new MediaQuery("(pointer: coarse)", false);
</script>

<div class="landing-root">
	<!-- data-sky-clear: the sky's cycling spotlight keeps out from behind it -->
	<div class="content frosted" style="--blur: 0.5px" data-sky-clear>
		<div class="header">
			<Header />
		</div>

		<div class="text">
			<h1>{@html hed}</h1>

			<div class="byline">{@html byline}</div>

			<!-- the slide has no arrows: a click anywhere (Index) enters the piece -->
			<div class="cue">
				<div class="continue">
					{touch.current ? "Tap" : "Click"} anywhere to continue
				</div>
				<div class="sound">(There will be sound!)</div>
			</div>
		</div>
	</div>
</div>

<style>
	.landing-root {
		max-width: var(--col-width);
		height: 100%;
		margin: 0 auto;
		padding: clamp(0.5rem, 4cqh, 2rem) 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
	}

	.content {
		width: 100%;
		min-height: 0;
		padding: 1rem;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.header {
		flex: none;
		width: 100%;
	}

	.header :global(header) {
		height: clamp(3.25rem, 15cqh, 7.25rem);
	}

	.header :global(.wordmark) {
		padding: clamp(4px, 3cqh, 32px) 0;
	}

	.text {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: clamp(0.5rem, 4cqh, 2rem);
		min-height: 0;
	}

	h1 {
		font-weight: bold;
		margin: 0 auto;
		text-align: center;
		font-size: clamp(2rem, min(10cqh, 11cqw), 4.5rem);
		line-height: 1.1;
	}

	.byline {
		text-align: center;
		font-size: clamp(0.75rem, 3cqh, 1rem);
	}

	:global(.byline a) {
		font-weight: bold;
		color: var(--color-accent-2);
		text-decoration-color: var(--color-accent-2);
	}

	:global(.byline a:hover) {
		color: var(--color-accent-1);
		text-decoration-color: var(--color-accent-1);
	}

	.cue {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25rem;
		text-align: center;
	}

	.continue {
		text-transform: uppercase;
		margin-top: 4rem;
		font-size: clamp(1rem, 2.75cqh, 0.875rem);
	}

	.sound {
		color: var(--color-gray-300);
		font-size: clamp(0.75rem, 3cqh, 0.875rem);
	}
</style>
