<script lang="ts">
	import type { CorrectedSongSection } from "../../../../data/hand-corrected-songs.js";
	import { diffSections } from "../chordDiff.js";

	let {
		before,
		after,
		onlyChanges = false
	}: {
		before: CorrectedSongSection[];
		after: CorrectedSongSection[];
		onlyChanges?: boolean;
	} = $props();

	const sections = $derived(
		diffSections(before, after).filter(
			(s) => !onlyChanges || s.status !== "same"
		)
	);
</script>

<div class="diff">
	{#if sections.length === 0}
		<p class="none">No chord changes.</p>
	{/if}
	{#each sections as section, index (index)}
		<div class="row" data-status={section.status}>
			<div class="label">
				<span class="name">{section.name}</span>
				{#if section.status !== "same"}
					<span class="status">{section.status}</span>
				{/if}
				{#if section.keyChange}
					<span class="key-change"
						>{section.keyChange.before} → {section.keyChange.after}</span
					>
				{/if}
			</div>
			<div class="tokens">
				{#each section.tokens as token, i (i)}
					<span class="token {token.kind}">{token.token}</span>
				{/each}
			</div>
		</div>
	{/each}
	<p class="legend">
		<span class="token removed">removed</span>
		<span class="token added">added</span>
	</p>
</div>

<style>
	.diff {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.row {
		display: grid;
		grid-template-columns: 11rem 1fr;
		gap: 0.5rem;
		align-items: start;
	}

	.label {
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
		font-size: 0.75rem;
	}

	.name {
		color: #e4e4e7;
	}

	.status,
	.key-change {
		font-size: 0.65rem;
		color: #fbbf24;
	}

	.row[data-status="same"] .name {
		color: #71717a;
	}

	.tokens {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
	}

	.token {
		font-size: 0.75rem;
		padding: 0.0625rem 0.3rem;
		border-radius: 0.25rem;
		background: #18181b;
		color: #a1a1aa;
	}

	.token.removed {
		background: #3b1219;
		color: #fca5a5;
		text-decoration: line-through;
	}

	.token.added {
		background: #0f2e1d;
		color: #86efac;
	}

	.legend,
	.none {
		margin: 0;
		font-size: 0.65rem;
		color: #71717a;
	}
</style>
