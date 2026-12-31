<script lang="ts">
	import ClusterTitle from "$components/ClusterTitle.svelte";
	import { shownName } from "$runes/chordNotation.svelte.js";
	import type { ClusterTitleSpot } from "./clusterTitles.js";

	// Each cluster's small title under its outline at dot zoom (see
	// placeClusterTitles). With onSelect, clicking one picks its cluster,
	// like clicking its hex. With isPlayable, a speaker marks the titles
	// whose cluster has examples to play.
	let {
		titles,
		onSelect = null,
		isPlayable = null,
		onHover = null,
		nameFadeOf = null,
		chordsFade = 1
	}: {
		titles: readonly ClusterTitleSpot[];
		// Each title's name's opacity (on top of its own) and every title's
		// chords', while map labels glide into their places; null shows them.
		nameFadeOf?: ((name: string) => number) | null;
		chordsFade?: number;
		onSelect?: ((name: string) => void) | null;
		isPlayable?: ((name: string) => boolean) | null;
		// The title under the pointer (null when it leaves).
		onHover?: ((name: string | null) => void) | null;
	} = $props();

	let hoveredName = $state<string | null>(null);
	const hover = (name: string | null) => {
		hoveredName = name;
		onHover?.(name);
	};

	// A title removed under the pointer never sees it leave.
	$effect(() => {
		if (
			hoveredName !== null &&
			!titles.some(({ name }) => name === hoveredName)
		) {
			hover(null);
		}
	});
</script>

{#each titles as title (title.hash)}
	{#if onSelect}
		<button
			class="title"
			style:left="{title.x}px"
			style:top="{title.y}px"
			style:--fade={title.opacity}
			style:--name-fade={nameFadeOf?.(title.name) ?? 1}
			style:--chords-fade={chordsFade}
			aria-label="Explore {shownName(title.name)}"
			onpointerenter={() => hover(title.name)}
			onpointerleave={() => hover(null)}
			onclick={(event) => {
				// the map underneath would treat it as a background click
				event.stopPropagation();
				onSelect(title.name);
			}}
		>
			<ClusterTitle
				cluster={title.name}
				size="small"
				playable={isPlayable?.(title.name) ?? false}
				namePx={title.px}
			/>
		</button>
	{:else}
		<div
			class="title"
			style:left="{title.x}px"
			style:top="{title.y}px"
			style:--fade={title.opacity}
			style:--name-fade={nameFadeOf?.(title.name) ?? 1}
			style:--chords-fade={chordsFade}
		>
			<ClusterTitle cluster={title.name} size="small" namePx={title.px} />
		</div>
	{/if}
{/each}

<style>
	.title {
		position: absolute;
		transform: translateX(-50%);
		pointer-events: none;
		opacity: var(--fade, 1);
	}

	button.title {
		all: unset;
		position: absolute;
		transform: translateX(-50%);
		pointer-events: auto;
		cursor: pointer;
		border-radius: 0.5rem;
		opacity: var(--fade, 1);
	}

	button.title:hover {
		opacity: calc(var(--fade, 1) * 0.8);
	}

	button.title:focus-visible {
		outline: 2px solid #fff;
		outline-offset: 4px;
	}
</style>
