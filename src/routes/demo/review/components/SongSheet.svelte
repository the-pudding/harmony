<script lang="ts">
	import type { GroupedSong } from "../../../../data/songBrowser.js";
	import type { MatchLayout, MatchSpan } from "../../../../data/songReview.js";
	import { matchLabels } from "../matchLabels.js";
	import { unitFits } from "../reviewSong.js";

	// The whole song at a glance, read-only, for playing along while
	// reviewing: every section in order with its chords, and — when a layout
	// is given — the matched progressions boxed over them, one group per
	// repeat, so the matching can be checked by eye.
	let {
		song,
		layout,
		layoutNote = ""
	}: {
		song: GroupedSong;
		layout?: MatchLayout | null;
		layoutNote?: string;
	} = $props();

	const CHORDS_PER_GROUP = 4;

	let show = $state<"both" | "names" | "numerals">("both");
	let showMatching = $state(true);

	type Block =
		| { kind: "span"; span: MatchSpan; groups: number[][] }
		| { kind: "free"; groups: number[][] };

	const chunk = (positions: number[], size: number): number[][] =>
		Array.from({ length: Math.ceil(positions.length / size) }, (_, i) =>
			positions.slice(i * size, (i + 1) * size)
		);

	// One group per repeat of the unit, counting repeated chords as one (as
	// the matcher does).
	// One group per repeat of the unit. Boxes drawn in the review tool are
	// the unit literally repeated, so they split into equal chunks; boxes from
	// the automatic matcher count repeated chords once, so they're split by
	// chord changes instead.
	const repeatGroups = (tokens: string[], span: MatchSpan): number[][] => {
		const unitLength = Math.max(1, span.unit.length);
		const positions = Array.from(
			{ length: span.length },
			(_, i) => span.start + i
		);
		const literal =
			span.length % unitLength === 0 &&
			positions.every((p, i) => tokens[p] === span.unit[i % unitLength]);
		if (literal) return chunk(positions, unitLength);
		const groups: number[][] = [];
		let changes = -1;
		for (let p = span.start; p < span.start + span.length; p++) {
			if (p === span.start || tokens[p] !== tokens[p - 1]) changes++;
			const g = Math.floor(changes / unitLength);
			(groups[g] ??= []).push(p);
		}
		return groups.filter(Boolean);
	};

	const blocksFor = (sectionIndex: number): Block[] => {
		const tokens = song.sections[sectionIndex].romanTokens;
		const positions = tokens.map((_, i) => i);
		const spans =
			showMatching && layout
				? [...(layout.sections[sectionIndex]?.spans ?? [])]
						// Never draw past the section's chords, whatever the layout says.
						.filter((span) => span.start < tokens.length && span.length > 0)
						.map((span) => ({
							...span,
							length: Math.min(span.length, tokens.length - span.start)
						}))
						.sort((a, b) => a.start - b.start)
				: [];
		const blocks: Block[] = [];
		let cursor = 0;
		for (const span of spans) {
			if (span.start > cursor)
				blocks.push({
					kind: "free",
					groups: chunk(positions.slice(cursor, span.start), CHORDS_PER_GROUP)
				});
			blocks.push({ kind: "span", span, groups: repeatGroups(tokens, span) });
			cursor = Math.max(cursor, span.start + span.length);
		}
		if (cursor < tokens.length)
			blocks.push({
				kind: "free",
				groups: chunk(positions.slice(cursor), CHORDS_PER_GROUP)
			});
		return blocks;
	};

	const labels = $derived(layout ? matchLabels(song, layout) : null);

	const chordCount = $derived(
		song.sections.reduce((n, section) => n + section.romanTokens.length, 0)
	);
	const boxedCount = $derived(
		layout
			? layout.sections.reduce(
					(n, section) => n + section.spans.reduce((m, s) => m + s.length, 0),
					0
				)
			: 0
	);
</script>

{#snippet chord(si: number, ci: number)}
	<span class="chord">
		{#if show !== "numerals"}
			<span class="chord-name"
				>{(song.sections[si].chords[ci] ?? "").replace(" / ", "/")}</span
			>
		{/if}
		{#if show !== "names"}
			<span class="roman" class:alone={show === "numerals"}
				>{song.sections[si].romanTokens[ci]}</span
			>
		{/if}
	</span>
{/snippet}

<div class="sheet">
	<div class="sheet-header">
		<h3>Song</h3>
		<span class="muted"
			>{song.sections.length} sections · {chordCount} chords{layout &&
			showMatching
				? ` · ${boxedCount} matched`
				: ""}{layoutNote ? ` · ${layoutNote}` : ""}</span
		>
		<span class="spacer"></span>
		{#if layout}
			<label class="toggle">
				<input type="checkbox" bind:checked={showMatching} /> Matching
			</label>
		{/if}
		<div class="segmented" role="group" aria-label="Show chords as">
			<button
				type="button"
				class:active={show === "both"}
				onclick={() => (show = "both")}>Both</button
			>
			<button
				type="button"
				class:active={show === "names"}
				onclick={() => (show = "names")}>Chords</button
			>
			<button
				type="button"
				class:active={show === "numerals"}
				onclick={() => (show = "numerals")}>Numerals</button
			>
		</div>
	</div>

	{#each song.sections as section, si (si)}
		<div class="section">
			<div class="label">
				<span class="name">{section.label ?? `Section ${si + 1}`}</span>
				<span class="key">{section.keyLabel ?? section.scale}</span>
			</div>
			<div class="blocks">
				{#each blocksFor(si) as block, bi (bi)}
					{#if block.kind === "span" && labels}
						{@const fits = unitFits(
							section.romanTokens.slice(
								block.span.start,
								block.span.start + block.span.length
							),
							block.span.unit
						)}
						<div
							class="match"
							class:misfit={!fits}
							style="--color: {labels.colorOf(si, block.span)};"
							title={fits
								? ""
								: "The chords in this box aren't its unit repeated"}
						>
							<span class="match-label"
								>{labels.labelOf(si, block.span)}{block.span.repeatCount > 1
									? ` ×${block.span.repeatCount}`
									: ""}{fits ? "" : " ⚠"}</span
							>
							<div class="match-chords">
								{#each block.groups as group, gi (gi)}
									<div class="group">
										{#each group as ci (ci)}
											{@render chord(si, ci)}
										{/each}
									</div>
								{/each}
							</div>
						</div>
					{:else}
						<div class="free" class:unmatched={showMatching && layout}>
							{#each block.groups as group, gi (gi)}
								<div class="group">
									{#each group as ci (ci)}
										{@render chord(si, ci)}
									{/each}
								</div>
							{/each}
						</div>
					{/if}
				{/each}
			</div>
		</div>
	{/each}
</div>

<style>
	.sheet {
		display: flex;
		flex-direction: column;
		gap: 0.625rem;
		padding: 0.875rem;
		border: 1px solid #27272a;
		border-radius: 0.5rem;
		background: #0c0c0f;
	}

	.sheet-header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.625rem;
	}

	h3 {
		margin: 0;
		font-size: 0.85rem;
	}

	.muted {
		font-size: 0.7rem;
		color: #71717a;
	}

	.spacer {
		flex: 1;
	}

	.toggle {
		display: flex;
		align-items: center;
		gap: 0.3rem;
		font-size: 0.7rem;
		color: #a1a1aa;
	}

	.section {
		display: grid;
		grid-template-columns: 9rem 1fr;
		gap: 0.75rem;
		align-items: start;
		padding: 0.5rem 0;
		border-top: 1px solid #1c1c20;
	}

	.label {
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
		padding-top: 0.2rem;
	}

	.name {
		font-size: 0.8rem;
		font-weight: 600;
		color: #e4e4e7;
	}

	.key {
		font-size: 0.65rem;
		color: #71717a;
	}

	.blocks {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem;
		align-items: flex-start;
	}

	.match {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		padding: 0.2rem 0.3rem 0.3rem;
		border: 2px solid var(--color);
		border-radius: 0.35rem;
		background: color-mix(in srgb, var(--color) 16%, transparent);
	}

	.match.misfit {
		border-style: dashed;
	}

	.match-label {
		font-size: 0.6rem;
		color: #e4e4e7;
		white-space: nowrap;
	}

	.match-chords,
	.free {
		display: flex;
		flex-wrap: wrap;
		row-gap: 0.25rem;
	}

	.free {
		padding-top: 1.05rem;
	}

	.free.unmatched .chord-name,
	.free.unmatched .roman {
		color: #a1a1aa;
	}

	.group {
		display: flex;
		column-gap: 0.55rem;
		padding: 0 0.5rem;
		border-left: 1px solid #3f3f46;
	}

	.group:first-child {
		border-left: none;
		padding-left: 0.2rem;
	}

	.chord {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		min-width: 2.25rem;
	}

	.chord-name {
		font-size: 0.95rem;
		font-weight: 600;
		color: #f4f4f5;
		white-space: nowrap;
	}

	.roman {
		font-size: 0.65rem;
		color: #a1a1aa;
	}

	.roman.alone {
		font-size: 0.95rem;
		font-weight: 600;
		color: #f4f4f5;
	}
</style>
