<script lang="ts">
	import type {
		CorrectedSongContents,
		CorrectedSongSection
	} from "../../../../data/hand-corrected-songs.js";
	import {
		SCALE_INTERVALS,
		type ScaleName
	} from "../../../../chord-processing/scale-intervals.js";
	import { humanizeScale } from "../../../../data/songBrowser.js";
	import {
		KEY_NAMES,
		parseChordText,
		type ParsedChordToken
	} from "../chordTokenInput.js";
	import { chordContentsEqual } from "../../../../data/songReview.js";
	import ChordDiffView from "./ChordDiffView.svelte";

	let {
		before,
		saved,
		busy,
		dirty = $bindable(false),
		onsave
	}: {
		before: CorrectedSongContents;
		saved: CorrectedSongContents;
		busy: boolean;
		dirty?: boolean;
		onsave: (contents: CorrectedSongContents) => void;
	} = $props();

	type DraftSection = {
		id: number;
		name: string;
		key: string;
		scale: ScaleName;
		text: string;
	};

	const SCALES = Object.keys(SCALE_INTERVALS) as ScaleName[];
	let nextId = 0;

	const toDraft = (section: CorrectedSongSection): DraftSection => ({
		id: nextId++,
		name: section.name,
		key: section.key,
		scale: (section.scale in SCALE_INTERVALS
			? section.scale
			: "major") as ScaleName,
		text: section.romanTokens.join(" ")
	});

	let draft = $state<DraftSection[]>([]);
	let view = $state<"edit" | "diff">("edit");
	// The whole-song key picker; starts at the first section's key.
	let songKey = $state("C");
	let songScale = $state<ScaleName>("major");

	// Start over from the saved chords whenever they change (another song,
	// or a save landed).
	$effect(() => {
		draft = saved.sections.map(toDraft);
	});

	$effect(() => {
		const first = saved.sections[0];
		if (!first) return;
		songKey = first.key;
		songScale = (
			first.scale in SCALE_INTERVALS ? first.scale : "major"
		) as ScaleName;
	});

	const sectionKeys = $derived([
		...new Set(
			draft.map((section) => `${section.key} ${humanizeScale(section.scale)}`)
		)
	]);
	const allInSongKey = $derived(
		draft.every(
			(section) => section.key === songKey && section.scale === songScale
		)
	);

	// Every section to the chosen key, each changed exactly as its own key
	// picker would.
	const setSongKey = () => {
		draft.forEach((_, index) => changeKey(index, songKey, songScale));
	};

	const parsedBySection = $derived(
		draft.map((section) =>
			parseChordText(section.text, section.key, section.scale)
		)
	);

	const problems = $derived(
		draft.flatMap((section, index) => {
			const tokens = parsedBySection[index];
			const label = section.name.trim() || `Section ${index + 1}`;
			const errors = tokens.flatMap((t) =>
				t.ok ? [] : [`${label}: ${t.error}`]
			);
			if (!section.name.trim())
				errors.push(`Section ${index + 1} needs a name`);
			if (tokens.length === 0) errors.push(`${label} has no chords`);
			return errors;
		})
	);

	const draftContents = $derived<CorrectedSongContents>({
		sections: draft.map((section, index) => ({
			name: section.name.trim(),
			key: section.key,
			scale: section.scale,
			romanTokens: parsedBySection[index].flatMap((t) =>
				t.ok ? [t.roman] : []
			)
		}))
	});

	// The draft as typed, before unreadable numerals are simplified: what
	// "unsaved changes" compares against, so simply opening a song whose data
	// has numerals like "V7(b9)" doesn't count as an edit.
	const typedContents = $derived<CorrectedSongContents>({
		sections: draft.map((section, index) => ({
			name: section.name.trim(),
			key: section.key,
			scale: section.scale,
			romanTokens: parsedBySection[index].map((t) =>
				t.ok && !t.simplifiedFrom ? t.roman : t.input.trim()
			)
		}))
	});

	$effect(() => {
		dirty = !chordContentsEqual(typedContents, saved);
	});

	const differsFromOriginal = $derived(
		!chordContentsEqual(typedContents, before)
	);

	// Numerals the data pipeline can't read, and what saving turns them into.
	const simplifications = $derived([
		...new Map(
			parsedBySection
				.flat()
				.flatMap((t) =>
					t.ok && t.simplifiedFrom ? [[t.simplifiedFrom, t.roman] as const] : []
				)
		).entries()
	]);

	// Rewrite typed chord names as roman numerals once the reviewer leaves
	// the box; unreadable and to-be-simplified tokens stay as typed.
	const normalize = (index: number) => {
		const tokens = parsedBySection[index];
		draft[index].text = tokens
			.map((t) => (t.ok && !t.simplifiedFrom ? t.roman : t.input.trim()))
			.join(" ");
	};

	// Changing a key keeps the numerals and moves the chords to the new key.
	const changeKey = (index: number, key: string, scale: ScaleName) => {
		draft[index].key = key;
		draft[index].scale = scale;
	};

	const move = (index: number, delta: number) => {
		const target = index + delta;
		if (target < 0 || target >= draft.length) return;
		const next = [...draft];
		[next[index], next[target]] = [next[target], next[index]];
		draft = next;
	};

	const duplicate = (index: number) => {
		const copy = {
			...draft[index],
			id: nextId++,
			name: `${draft[index].name} (copy)`
		};
		draft = [...draft.slice(0, index + 1), copy, ...draft.slice(index + 1)];
	};

	const remove = (index: number) => {
		draft = draft.filter((_, i) => i !== index);
	};

	const addSection = () => {
		const last = draft[draft.length - 1];
		draft = [
			...draft,
			{
				id: nextId++,
				name: "",
				key: last?.key ?? "C",
				scale: last?.scale ?? "major",
				text: ""
			}
		];
	};

	const discard = () => {
		draft = saved.sections.map(toDraft);
	};

	const resetToOriginal = () => {
		draft = before.sections.map(toDraft);
	};

	const tokenTitle = (token: ParsedChordToken): string =>
		!token.ok
			? token.error
			: token.simplifiedFrom
				? `Can't be read as written; saved as ${token.roman} (${token.chordName})`
				: `${token.roman} = ${token.chordName}`;
</script>

<div class="chord-editor">
	<div class="toolbar">
		<div class="segmented" role="group" aria-label="Chord view">
			<button
				type="button"
				class:active={view === "edit"}
				onclick={() => (view = "edit")}>Edit</button
			>
			<button
				type="button"
				class:active={view === "diff"}
				onclick={() => (view = "diff")}>Diff vs original</button
			>
		</div>
	</div>

	{#if view === "edit"}
		<div class="song-key">
			<span class="song-key-label">Whole song key</span>
			<select bind:value={songKey} aria-label="Whole song key">
				{#each KEY_NAMES as key (key)}
					<option value={key}>{key}</option>
				{/each}
				{#if !KEY_NAMES.includes(songKey)}
					<option value={songKey}>{songKey}</option>
				{/if}
			</select>
			<select bind:value={songScale} aria-label="Whole song scale">
				{#each SCALES as scale (scale)}
					<option value={scale}>{humanizeScale(scale)}</option>
				{/each}
			</select>
			<button type="button" disabled={allInSongKey} onclick={setSongKey}
				>Set every section to {songKey} {humanizeScale(songScale)}</button
			>
			<span class="muted"
				>{sectionKeys.length === 1
					? `All sections are in ${sectionKeys[0]}`
					: `Sections are in ${sectionKeys.join(", ")}`}</span
			>
		</div>
	{/if}

	{#if view === "diff"}
		<ChordDiffView before={before.sections} after={draftContents.sections} />
	{:else}
		<p class="hint">
			Type roman numerals (<code>vi IV I V</code>) or chord names (<code
				>Am F C G</code
			>), separated by spaces. Chord names become numerals in the section's key.
		</p>
		{#each draft as section, index (section.id)}
			<div class="section">
				<div class="section-header">
					<input
						class="name"
						bind:value={section.name}
						placeholder="Section name"
						aria-label="Section name"
					/>
					<select
						aria-label="Key"
						value={section.key}
						onchange={(e) =>
							changeKey(index, e.currentTarget.value, section.scale)}
					>
						{#each KEY_NAMES as key (key)}
							<option value={key}>{key}</option>
						{/each}
						{#if !KEY_NAMES.includes(section.key)}
							<option value={section.key}>{section.key}</option>
						{/if}
					</select>
					<select
						aria-label="Scale"
						value={section.scale}
						onchange={(e) =>
							changeKey(index, section.key, e.currentTarget.value as ScaleName)}
					>
						{#each SCALES as scale (scale)}
							<option value={scale}>{humanizeScale(scale)}</option>
						{/each}
					</select>
					<span class="spacer"></span>
					<button
						type="button"
						class="icon"
						title="Move up"
						disabled={index === 0}
						onclick={() => move(index, -1)}>↑</button
					>
					<button
						type="button"
						class="icon"
						title="Move down"
						disabled={index === draft.length - 1}
						onclick={() => move(index, 1)}>↓</button
					>
					<button
						type="button"
						class="icon"
						title="Duplicate section"
						onclick={() => duplicate(index)}>⧉</button
					>
					<button
						type="button"
						class="icon danger"
						title="Delete section"
						onclick={() => remove(index)}>✕</button
					>
				</div>
				<textarea
					class="chords"
					rows="2"
					spellcheck="false"
					bind:value={section.text}
					onblur={() => normalize(index)}
					aria-label="{section.name} chords"
				></textarea>
				<div class="tokens">
					{#each parsedBySection[index] as token, i (i)}
						<span
							class="token"
							class:bad={!token.ok}
							class:simplified={token.ok && token.simplifiedFrom}
							title={tokenTitle(token)}
						>
							<span class="roman"
								>{token.ok && !token.simplifiedFrom
									? token.roman
									: token.input}</span
							>
							<span class="name-label"
								>{!token.ok
									? "?"
									: token.simplifiedFrom
										? `→ ${token.roman}`
										: token.chordName}</span
							>
						</span>
					{/each}
				</div>
			</div>
		{/each}
		<button type="button" class="add" onclick={addSection}>+ Add section</button
		>
	{/if}

	{#if simplifications.length > 0}
		<p class="simplify-note">
			Some numerals in the data can't be read by the rest of the pipeline. If
			you save, they become the nearest readable chord:
			{simplifications.map(([from, to]) => `${from} → ${to}`).join(", ")}.
			Retype any that should be something else.
		</p>
	{/if}

	{#if problems.length > 0}
		<ul class="problems">
			{#each problems as problem (problem)}
				<li>{problem}</li>
			{/each}
		</ul>
	{/if}

	<div class="actions">
		<button
			type="button"
			class="primary"
			disabled={busy || !dirty || problems.length > 0}
			onclick={() => onsave(draftContents)}>Save chords</button
		>
		{#if dirty}
			<button type="button" onclick={discard} disabled={busy}
				>Discard unsaved changes</button
			>
		{/if}
		{#if differsFromOriginal}
			<button type="button" onclick={resetToOriginal} disabled={busy}
				>Reset to original chords</button
			>
		{/if}
		{#if dirty}
			<span class="unsaved">Unsaved changes</span>
		{/if}
	</div>
</div>

<style>
	.chord-editor {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.toolbar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		justify-content: space-between;
	}

	.song-key {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		padding: 0.5rem 0.625rem;
		border: 1px solid #27272a;
		border-radius: 0.375rem;
		background: #0f0f12;
	}

	.song-key-label {
		font-size: 0.75rem;
		font-weight: 600;
		color: #e4e4e7;
	}

	.song-key .muted {
		font-size: 0.7rem;
		color: #71717a;
	}

	.hint {
		margin: 0;
		font-size: 0.7rem;
		color: #71717a;
	}

	code {
		color: #d4d4d8;
	}

	.section {
		display: flex;
		flex-direction: column;
		gap: 0.375rem;
		padding: 0.625rem;
		border: 1px solid #27272a;
		border-radius: 0.375rem;
		background: #0f0f12;
	}

	.section-header {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		flex-wrap: wrap;
	}

	.spacer {
		flex: 1;
	}

	.name {
		width: 12rem;
		font-weight: 600;
	}

	.chords {
		width: 100%;
		box-sizing: border-box;
		resize: vertical;
		font: inherit;
		font-size: 0.8rem;
	}

	.tokens {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
	}

	.token {
		display: inline-flex;
		flex-direction: column;
		align-items: center;
		min-width: 2.25rem;
		padding: 0.125rem 0.3rem;
		border-radius: 0.25rem;
		background: #18181b;
		border: 1px solid #27272a;
	}

	.token.simplified {
		border-color: #d97706;
		background: #2a1d08;
	}

	.simplified .name-label {
		color: #fbbf24;
	}

	.simplify-note {
		margin: 0;
		font-size: 0.7rem;
		color: #fbbf24;
	}

	.token.bad {
		border-color: #f87171;
		background: #2a1215;
	}

	.roman {
		font-size: 0.75rem;
		color: #f4f4f5;
	}

	.name-label {
		font-size: 0.6rem;
		color: #71717a;
	}

	.problems {
		margin: 0;
		padding-left: 1.1rem;
		font-size: 0.7rem;
		color: #fca5a5;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
	}

	.unsaved {
		font-size: 0.7rem;
		color: #fbbf24;
	}

	.add {
		align-self: flex-start;
	}

	.icon {
		padding: 0.125rem 0.4rem;
	}

	.danger:hover:not(:disabled) {
		color: #fca5a5;
		border-color: #7f1d1d;
	}
</style>
