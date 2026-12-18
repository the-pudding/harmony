<script lang="ts" module>
	import type { MatchSpan as Span } from "../../../../data/songReview.js";

	// A stretch of a section where `compareLayout` differs from the boxes being
	// edited, and the boxes `compareLayout` has there.
	export type CompareRegion = {
		section: number;
		start: number;
		length: number;
		spans: Span[];
	};
</script>

<script lang="ts">
	import type { Snippet } from "svelte";
	import type { CoreProgression } from "$data/core-progressions.js";
	import type { GroupedSong } from "../../../../data/songBrowser.js";
	import type { MatchLayout, MatchSpan } from "../../../../data/songReview.js";
	import { matchLabels } from "../matchLabels.js";
	import {
		displayRomanToken,
		isDoubledChord
	} from "../../../../data/doubledChords.js";
	import { boxAt } from "../boxNaming.js";

	let {
		song,
		layout = $bindable(),
		coreProgressions,
		autoLayout,
		readonly = false,
		onlySections,
		compareLayout,
		compareRegions = [],
		belowSection,
		sectionActions,
		altChords
	}: {
		song: GroupedSong;
		layout: MatchLayout;
		coreProgressions: CoreProgression[];
		autoLayout?: MatchLayout;
		readonly?: boolean;
		// Show just these sections (by index); all when left out.
		onlySections?: number[];
		// Another layout (e.g. the matcher's) to show as a thin row of labels
		// above each section, over just `compareRegions`.
		compareLayout?: MatchLayout;
		compareRegions?: CompareRegion[];
		// Rendered under each section, given its index.
		belowSection?: Snippet<[number]>;
		// Extra buttons in each section's header, given its index.
		sectionActions?: Snippet<[number]>;
		// A third row of chord names per section (e.g. in another key).
		altChords?: string[][];
	} = $props();

	const CELL = 54;

	type Selection = { section: number; index: number } | null;
	type DragMode = "move" | "resize-left" | "resize-right" | "create";
	type Drag = {
		section: number;
		mode: DragMode;
		index: number;
		originCell: number;
		originStart: number;
		originLength: number;
		lo: number;
		hi: number;
		start: number;
		length: number;
		moved: boolean;
	};

	let selection = $state<Selection>(null);
	let drag = $state<Drag | null>(null);
	let stripEls = $state<HTMLDivElement[]>([]);

	const labels = $derived(matchLabels(song, layout, coreProgressions));
	const compareLabels = $derived(
		compareLayout && compareRegions.length > 0
			? matchLabels(song, compareLayout, coreProgressions)
			: null
	);
	const regionsIn = (sectionIndex: number) =>
		compareRegions.filter((region) => region.section === sectionIndex);

	const coreNameOf = (sectionIndex: number, span: MatchSpan) =>
		labels.coreNameOf(sectionIndex, span);
	const colorOf = (sectionIndex: number, span: MatchSpan) =>
		labels.colorOf(sectionIndex, span);

	const spansOf = (sectionIndex: number): MatchSpan[] =>
		layout.sections[sectionIndex]?.spans ?? [];

	// Spans as drawn, with the one being dragged at its in-progress position.
	const displaySpans = (
		sectionIndex: number
	): { span: MatchSpan; index: number }[] => {
		const spans = spansOf(sectionIndex).map((span, index) => ({ span, index }));
		if (!drag || drag.section !== sectionIndex) return spans;
		if (drag.mode === "create")
			return [
				...spans,
				{
					span: {
						start: drag.start,
						length: drag.length,
						unit: [],
						repeatCount: 1
					},
					index: -1
				}
			];
		return spans.map((entry) =>
			entry.index === drag!.index
				? {
						...entry,
						span: { ...entry.span, start: drag!.start, length: drag!.length }
					}
				: entry
		);
	};

	// The run of cells around `cell` not covered by any other box.
	const freeRegion = (
		sectionIndex: number,
		excludeIndex: number,
		cell: number
	): [number, number] => {
		const length = song.sections[sectionIndex].romanTokens.length;
		let lo = 0;
		let hi = length;
		spansOf(sectionIndex).forEach((span, index) => {
			if (index === excludeIndex) return;
			const end = span.start + span.length;
			if (end <= cell) lo = Math.max(lo, end);
			else if (span.start > cell) hi = Math.min(hi, span.start);
		});
		return [lo, hi];
	};

	const cellAt = (sectionIndex: number, clientX: number): number => {
		const el = stripEls[sectionIndex];
		const count = song.sections[sectionIndex].romanTokens.length;
		if (!el) return 0;
		const x = clientX - el.getBoundingClientRect().left;
		return Math.max(0, Math.min(count - 1, Math.floor(x / CELL)));
	};

	const startDrag = (
		event: PointerEvent,
		sectionIndex: number,
		mode: DragMode,
		index: number
	) => {
		if (readonly || event.button !== 0) return;
		event.preventDefault();
		event.stopPropagation();
		const cell = cellAt(sectionIndex, event.clientX);
		const span = index >= 0 ? spansOf(sectionIndex)[index] : null;
		const [lo, hi] = freeRegion(sectionIndex, index, span ? span.start : cell);
		stripEls[sectionIndex]?.setPointerCapture(event.pointerId);
		drag = {
			section: sectionIndex,
			mode,
			index,
			originCell: cell,
			originStart: span?.start ?? cell,
			originLength: span?.length ?? 1,
			lo,
			hi,
			start: span?.start ?? cell,
			length: span?.length ?? 1,
			moved: false
		};
	};

	const onPointerMove = (event: PointerEvent, sectionIndex: number) => {
		if (!drag || drag.section !== sectionIndex) return;
		const cell = cellAt(sectionIndex, event.clientX);
		const { mode, lo, hi, originCell, originStart, originLength } = drag;
		const originEnd = originStart + originLength;
		let start = drag.start;
		let length = drag.length;
		if (mode === "move") {
			start = Math.max(
				lo,
				Math.min(hi - originLength, originStart + cell - originCell)
			);
			length = originLength;
		} else if (mode === "resize-left") {
			start = Math.max(lo, Math.min(originEnd - 1, cell));
			length = originEnd - start;
		} else if (mode === "resize-right") {
			const end = Math.max(originStart + 1, Math.min(hi, cell + 1));
			start = originStart;
			length = end - originStart;
		} else {
			const from = Math.max(lo, Math.min(originCell, cell));
			const to = Math.min(hi, Math.max(originCell, cell) + 1);
			start = from;
			length = to - from;
		}
		if (start !== drag.start || length !== drag.length || cell !== originCell) {
			drag = {
				...drag,
				start,
				length,
				moved: drag.moved || cell !== originCell
			};
		}
	};

	const setSpans = (sectionIndex: number, spans: MatchSpan[]) => {
		layout = {
			sections: layout.sections.map((section, i) =>
				i === sectionIndex
					? { spans: [...spans].sort((a, b) => a.start - b.start) }
					: section
			)
		};
	};

	const selectSpan = (sectionIndex: number, span: MatchSpan | null) => {
		if (!span) {
			selection = null;
			return;
		}
		const index = spansOf(sectionIndex).indexOf(span);
		selection = index === -1 ? null : { section: sectionIndex, index };
	};

	const endDrag = (sectionIndex: number) => {
		if (!drag || drag.section !== sectionIndex) return;
		const { mode, index, start, length, moved } = drag;
		drag = null;
		const spans = [...spansOf(sectionIndex)];
		if (!moved) {
			selectSpan(sectionIndex, mode === "create" ? null : spans[index]);
			return;
		}
		// Whatever's inside the box now decides what it is.
		const section = song.sections[sectionIndex];
		const changed = boxAt(section.romanTokens, section.scale, start, length);
		if (mode === "create") spans.push(changed);
		else spans[index] = changed;
		setSpans(sectionIndex, spans);
		selectSpan(sectionIndex, changed);
	};

	const deleteSelected = () => {
		if (!selection) return;
		const { section, index } = selection;
		setSpans(
			section,
			spansOf(section).filter((_, i) => i !== index)
		);
		selection = null;
	};

	const resetSection = (sectionIndex: number) => {
		if (!autoLayout) return;
		setSpans(sectionIndex, autoLayout.sections[sectionIndex]?.spans ?? []);
		selection = null;
	};

	const clearSection = (sectionIndex: number) => {
		setSpans(sectionIndex, []);
		selection = null;
	};

	const onKeydown = (event: KeyboardEvent) => {
		if (readonly || !selection) return;
		const target = event.target as HTMLElement | null;
		if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
			return;
		if (event.key === "Delete" || event.key === "Backspace") {
			event.preventDefault();
			deleteSelected();
		} else if (event.key === "Escape") {
			selection = null;
		}
	};

	const coveredCount = (sectionIndex: number): number =>
		spansOf(sectionIndex).reduce((n, span) => n + span.length, 0);
</script>

<svelte:window onkeydown={onKeydown} />

<div class="match-editor" class:readonly class:has-alt={altChords}>
	{#if !readonly}
		<p class="hint">
			Drag across chords to add a box · drag a box to shift it · drag its edges
			to lengthen or shorten it · select it and press Delete to remove it. Boxes
			are named from the chords inside them.
		</p>
	{/if}
	{#each song.sections as section, si (si)}
		{#if !onlySections || onlySections.includes(si)}
			{@const selectedHere =
				selection?.section === si ? spansOf(si)[selection.index] : null}
			{@const regions = compareLabels ? regionsIn(si) : []}
			<div class="section">
				<div class="section-header">
					<span class="name">{section.label ?? `Section ${si + 1}`}</span>
					<span class="meta">{section.keyLabel ?? section.scale}</span>
					<span class="meta"
						>{coveredCount(si)}/{section.romanTokens.length} chords boxed</span
					>
					{#if !readonly || sectionActions}
						<span class="spacer"></span>
					{/if}
					{@render sectionActions?.(si)}
					{#if !readonly}
						{#if autoLayout}
							<button
								type="button"
								class="small"
								onclick={() => resetSection(si)}>Automatic</button
							>
						{/if}
						<button type="button" class="small" onclick={() => clearSection(si)}
							>Clear</button
						>
					{/if}
				</div>
				<div class="scroller">
					{#if compareLabels && regions.length > 0}
						<div
							class="compare-strip"
							style="width: {section.romanTokens.length * CELL}px;"
							title="The matcher's boxes, where yours differ"
						>
							{#each regions as region (region.start)}
								<div
									class="compare-region"
									style="left: {region.start * CELL}px; width: {region.length *
										CELL}px;"
								>
									{#if region.spans.length === 0}
										<span class="compare-empty">matcher: no box</span>
									{/if}
								</div>
								{#each region.spans as span (span.start)}
									<div
										class="compare-box"
										style="left: {span.start * CELL}px; width: {span.length *
											CELL}px; --color: {compareLabels.colorOf(si, span)};"
									>
										<span class="label"
											>{compareLabels.labelOf(si, span)}{span.repeatCount > 1
												? ` ×${span.repeatCount}`
												: ""}</span
										>
									</div>
								{/each}
							{/each}
						</div>
					{/if}
					<div
						class="strip"
						bind:this={stripEls[si]}
						style="width: {section.romanTokens.length *
							CELL}px; --cell: {CELL}px;"
						role="presentation"
						onpointerdown={(e) => startDrag(e, si, "create", -1)}
						onpointermove={(e) => onPointerMove(e, si)}
						onpointerup={() => endDrag(si)}
						onpointercancel={() => (drag = null)}
					>
						{#each section.romanTokens as token, ci (ci)}
							<div class="cell" style="left: {ci * CELL}px;">
								<!-- a numeral doubled with its neighbour says how the two differ -->
								<span
									class="roman"
									class:doubled={isDoubledChord(section, ci)}
									title={isDoubledChord(section, ci)
										? `${token}: written as ${section.chords[ci]}`
										: undefined}>{displayRomanToken(section, ci)}</span
								>
								<span class="chord">{section.chords[ci]}</span>
								{#if altChords?.[si]}
									<span class="chord alt">{altChords[si][ci]}</span>
								{/if}
							</div>
						{/each}
						{#each displaySpans(si) as { span, index } (index)}
							{@const color = index === -1 ? "#a1a1aa" : colorOf(si, span)}
							{@const isSelected =
								selectedHere !== null && index === selection?.index}
							<div
								class="box"
								class:selected={isSelected}
								class:pending={index === -1}
								style="left: {span.start * CELL}px; width: {span.length *
									CELL}px; --color: {color};"
								role="button"
								tabindex="-1"
								onpointerdown={(e) => startDrag(e, si, "move", index)}
							>
								<span class="label">
									{#if index !== -1}
										{coreNameOf(si, span) ??
											span.unit.join("-")}{span.repeatCount > 1
											? ` ×${span.repeatCount}`
											: ""}
									{/if}
								</span>
								{#if !readonly && index !== -1}
									<span
										class="handle left"
										role="presentation"
										onpointerdown={(e) =>
											startDrag(e, si, "resize-left", index)}
									></span>
									<span
										class="handle right"
										role="presentation"
										onpointerdown={(e) =>
											startDrag(e, si, "resize-right", index)}
									></span>
								{/if}
							</div>
						{/each}
					</div>
				</div>

				{#if !readonly && selectedHere}
					{@const coreName = coreNameOf(si, selectedHere)}
					<div class="inspector">
						<span class="field-label">Chords</span>
						<span
							>{selectedHere.start + 1}–{selectedHere.start +
								selectedHere.length}</span
						>
						<span class="field-label">Counts as</span>
						<span class:core={coreName}
							>{coreName ??
								selectedHere.unit.join("-")}{selectedHere.repeatCount > 1
								? ` ×${selectedHere.repeatCount}`
								: ""}</span
						>
						<span class="field-label"
							>{coreName ? "core progression" : "not a core progression"}</span
						>
						<span class="spacer"></span>
						<button type="button" class="small danger" onclick={deleteSelected}
							>Delete box</button
						>
					</div>
				{/if}
				{@render belowSection?.(si)}
			</div>
		{/if}
	{/each}
</div>

<style>
	.match-editor {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}

	.hint {
		margin: 0;
		font-size: 0.7rem;
		color: #71717a;
	}

	.section {
		display: flex;
		flex-direction: column;
		gap: 0.375rem;
	}

	.section-header {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		font-size: 0.75rem;
	}

	.name {
		font-weight: 600;
		color: #e4e4e7;
	}

	.meta {
		color: #71717a;
		font-size: 0.7rem;
	}

	.spacer {
		flex: 1;
	}

	.scroller {
		overflow-x: auto;
		padding-bottom: 0.25rem;
	}

	.strip {
		position: relative;
		height: 4.25rem;
		user-select: none;
		touch-action: none;
		cursor: crosshair;
	}

	.readonly .strip {
		cursor: default;
		height: 3.75rem;
	}

	.has-alt .strip {
		height: 5rem;
	}

	.has-alt.readonly .strip {
		height: 4.5rem;
	}

	.compare-strip {
		position: relative;
		height: 1rem;
		margin-bottom: 0.2rem;
		pointer-events: none;
	}

	.compare-region {
		position: absolute;
		top: 0;
		bottom: 0;
		box-sizing: border-box;
		border: 1px dashed #52525b;
		border-radius: 0.25rem;
	}

	.compare-empty {
		position: absolute;
		left: 0.3rem;
		top: 0.1rem;
		font-size: 0.55rem;
		font-style: italic;
		color: #71717a;
		white-space: nowrap;
	}

	.compare-box {
		position: absolute;
		top: 0;
		bottom: 0;
		box-sizing: border-box;
		border: 1px solid var(--color);
		background: color-mix(in srgb, var(--color) 18%, transparent);
		border-radius: 0.25rem;
		opacity: 0.85;
	}

	.compare-box .label {
		top: 0.1rem;
		font-size: 0.55rem;
		color: #d4d4d8;
	}

	.cell {
		position: absolute;
		top: 1.1rem;
		bottom: 0;
		width: var(--cell);
		box-sizing: border-box;
		border-left: 1px solid #27272a;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.125rem;
		pointer-events: none;
	}

	.roman {
		font-size: 0.75rem;
		color: #f4f4f5;
	}

	.roman.doubled {
		color: #fbbf24;
		white-space: nowrap;
	}

	.chord {
		font-size: 0.6rem;
		color: #71717a;
		white-space: nowrap;
		overflow: hidden;
		max-width: 100%;
	}

	.chord.alt {
		color: #a5b4fc;
	}

	.box {
		position: absolute;
		top: 0;
		bottom: 0;
		box-sizing: border-box;
		border: 2px solid var(--color);
		background: color-mix(in srgb, var(--color) 22%, transparent);
		border-radius: 0.3rem;
		cursor: grab;
	}

	.readonly .box {
		cursor: default;
	}

	.box.pending {
		border-style: dashed;
	}

	.box.selected {
		box-shadow: 0 0 0 2px #f4f4f5;
	}

	.label {
		position: absolute;
		top: 0.05rem;
		left: 0.3rem;
		right: 0.3rem;
		font-size: 0.6rem;
		color: #f4f4f5;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		pointer-events: none;
	}

	.handle {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 7px;
		cursor: ew-resize;
	}

	.handle.left {
		left: -3px;
	}

	.handle.right {
		right: -3px;
	}

	.inspector {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 0.75rem;
		padding: 0.5rem 0.625rem;
		border: 1px solid #3f3f46;
		border-radius: 0.375rem;
		background: #111114;
		font-size: 0.7rem;
	}

	.field-label {
		color: #71717a;
	}

	.core {
		color: #86efac;
	}

	.small {
		font-size: 0.65rem;
		padding: 0.125rem 0.4rem;
	}

	.danger:hover {
		color: #fca5a5;
		border-color: #7f1d1d;
	}
</style>
