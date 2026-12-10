<script lang="ts">
	import MotifLeadSheet from "./MotifLeadSheet.svelte";
	import MotifLoop from "./MotifLoop.svelte";
	import MotifTimeline from "./MotifTimeline.svelte";
	import type { MotifName } from "./motifs";

	type Props = {
		name: MotifName;
		// small contexts (chapter titles): drops the tiny text labels
		compact?: boolean;
		// ms to wait before the entrance animation starts
		delay?: number;
	};

	let { name, compact = false, delay = 400 }: Props = $props();
</script>

<span class="motif {name}" class:compact aria-hidden="true">
	{#if name === "progression" || name === "progression-names"}
		<MotifLeadSheet {compact} {delay} />
	{:else if name === "loop"}
		<MotifLoop {compact} {delay} />
	{:else if name === "timeline"}
		<MotifTimeline {delay} />
	{/if}
</span>

<style>
	.motif {
		display: inline-block;
		vertical-align: middle;
		white-space: nowrap;
		line-height: 1;
	}
	.motif.compact {
		font-size: 0.85em;
	}
	/* struck-through (already debunked) points */
	:global(s) .motif {
		opacity: 0.45;
	}
</style>
