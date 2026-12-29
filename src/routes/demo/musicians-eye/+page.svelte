<script lang="ts">
	import "../review/review.css";
	import { onMount, tick } from "svelte";
	import { goto } from "$app/navigation";
	import ClusterYearBeeswarm from "$components/charts/ClusterYearBeeswarm.svelte";
	import {
		datedBeeswarmSongs,
		yearDomainOf
	} from "$components/charts/beeswarmSongs.js";
	import { page } from "$app/state";
	import coreProgressionsData from "$data/core-progressions.js";
	import TopNavBar from "../../../chord-search-demo/top-nav-bar/TopNavBar.svelte";
	import { TOP_NAV_HEIGHT } from "../../../chord-search-demo/constants.js";
	import { createAllSongsCoverageState } from "../define-chord-progression/compute-coverage-of-all-songs/createAllSongsCoverageState.svelte.js";
	import SongSelectDropdown from "../define-chord-progression/components/SongSelectDropdown.svelte";
	import { findGroupedSongByKey } from "../../../data/songBrowserData.js";
	import { handCorrectedSongs } from "../../../data/hand-corrected-songs.js";
	import {
		problematicSongs,
		trickySongsToMatchCorrectly
	} from "../../../data/hand-reviewed-songs.js";
	import {
		REVIEWERS,
		songChordsFingerprint,
		type MatchLayout,
		type Reviewer
	} from "../../../data/songReview.js";
	import {
		commentOn,
		EYE_CORRECTION_KINDS,
		commentsForSaving,
		describeSpans,
		EYE_CHORD_ISSUES,
		EYE_CUES,
		EYE_UNBOXED_REASONS,
		leavesChordsUnboxed,
		eyeSampleRank,
		layoutAdjustments,
		layoutsMatch,
		sectionNotesForSaving,
		splitRepeatedSpans,
		withComment,
		withSectionNote,
		type EyeAdjustment,
		type EyeChordIssue,
		type EyeComment,
		type EyeCorrectionKind,
		type EyeCue,
		type EyeDetails,
		type EyeUnboxedReason,
		type EyeLabel,
		type EyeSectionNote,
		type EyeSkipReason,
		type EyeSource
	} from "../../../data/musiciansEye.js";
	import { autoLayoutOf } from "../../../data/musiciansEyeEval.js";
	import {
		formatChordName,
		noteNameToPitchClass
	} from "../../../chord-processing/index.js";
	import { NOTE_NAMES } from "../../../chord-processing/chord-classifier/notes.js";
	import MatchEditor from "../review/components/MatchEditor.svelte";
	import { matchLabels } from "../review/matchLabels.js";
	import ProgressionShareBar from "$components/hexmap/components/ProgressionShareBar.svelte";
	import {
		popularPool,
		problematicPool,
		type ReviewPoolSong
	} from "../review/reviewPools.js";

	type Pool = Exclude<EyeSource, "picked">;

	const API = "/demo/musicians-eye/api";
	// Shared with /demo/review.
	const REVIEWER_STORAGE_KEY = "harmony-review-reviewer-name";
	const POOL_NAMES: Record<Pool, string> = {
		random: "random",
		popular: "popular",
		problematic: "likely wrong",
		flagged: "flagged"
	};
	const POOLS: Pool[] = ["random", "popular", "problematic", "flagged"];

	const coverage = createAllSongsCoverageState();

	let reviewer = $state<Reviewer | null>(null);
	let labels = $state.raw<Map<string, EyeLabel>>(new Map());
	let labelsLoaded = $state(false);
	let busy = $state(false);
	let actionError = $state("");
	let view = $state<"label" | "labelled">("label");
	let searchQuery = $state("");
	// The queue the current song was opened from.
	let openedFrom = $state<{ songKey: string; pool: Pool } | null>(null);
	let lastPool = $state<Pool>("random");

	let layoutDraft = $state.raw<MatchLayout | null>(null);
	// Which song + chords the drafts are for; see `activeDraft`.
	let layoutDraftKey = $state("");
	let noteDraft = $state("");
	let chordIssueDraft = $state<EyeChordIssue | "">("");
	let lyricsDraft = $state(false);
	// The key the reviewer hears the song in; "" keeps the charted key.
	let keyDraft = $state("");
	let commentsDraft = $state.raw<EyeComment[]>([]);
	let sectionNotesDraft = $state.raw<EyeSectionNote[]>([]);
	// Sections whose note form is open.
	let openNotes = $state.raw<Set<number>>(new Set());

	const songKey = $derived(page.url.searchParams.get("song"));

	// The Ultimate Guitar tab the current song's chords came from: undefined
	// while looking it up, null when there is none, which is likely a bug.
	let ugUrl = $state<string | null | undefined>(undefined);
	$effect(() => {
		const key = songKey;
		ugUrl = undefined;
		if (!key) return;
		void fetch(`${API}/ug-url?song=${encodeURIComponent(key)}`)
			.then((res) => (res.ok ? res.json() : null))
			.catch(() => null)
			.then((found: { url: string | null } | null) => {
				// A slow answer for a song already left is dropped.
				if (key === songKey) ugUrl = found?.url ?? null;
			});
	});

	onMount(() => {
		const stored = localStorage.getItem(REVIEWER_STORAGE_KEY);
		if (REVIEWERS.includes(stored as Reviewer)) reviewer = stored as Reviewer;
		void fetch(API)
			.then((res) => res.json())
			.then((loaded: EyeLabel[]) => {
				labels = new Map(loaded.map((label) => [label.songKey, label]));
				labelsLoaded = true;
			})
			.catch(
				(err) =>
					(actionError = err instanceof Error ? err.message : String(err))
			);
	});

	const chooseReviewer = (name: string) => {
		if (!REVIEWERS.includes(name as Reviewer)) return;
		reviewer = name as Reviewer;
		localStorage.setItem(REVIEWER_STORAGE_KEY, name);
	};

	// The song as the piece has it.
	const song = $derived(
		songKey ? findGroupedSongByKey(coverage.songs, songKey) : null
	);
	const fingerprint = $derived(song ? songChordsFingerprint(song) : "");
	const autoLayout = $derived(
		song ? splitRepeatedSpans(autoLayoutOf(song)) : null
	);

	// Labels saved before repeats were split still hold merged boxes; read them
	// the way they are now drawn.
	const savedLabel = $derived.by(() => {
		const label = songKey ? labels.get(songKey) : undefined;
		return label
			? {
					...label,
					auto: splitRepeatedSpans(label.auto),
					expected: splitRepeatedSpans(label.expected)
				}
			: null;
	});
	// The saved label, while it still lines up with the song's chords.
	const freshLabel = $derived(
		savedLabel && savedLabel.chordsFingerprint === fingerprint
			? savedLabel
			: null
	);
	// What corrections are measured against: the matcher's layout when the
	// song was labelled, so a correction (and its comments) stays a correction
	// after the matcher learns to get it right.
	const baseline = $derived(freshLabel?.auto ?? autoLayout);

	const draftKey = $derived(`${songKey}|${fingerprint}`);

	// Start from the saved label (or the matcher's layout) whenever the song,
	// its chords or its label change.
	$effect(() => {
		layoutDraft = freshLabel?.expected ?? autoLayout;
		noteDraft = freshLabel?.note ?? "";
		chordIssueDraft = freshLabel?.chordIssue ?? "";
		lyricsDraft = freshLabel?.lyricsWouldHelp ?? false;
		keyDraft = freshLabel?.key ?? "";
		commentsDraft = freshLabel?.comments ?? [];
		const sectionNotes = freshLabel?.sectionNotes ?? [];
		sectionNotesDraft = sectionNotes;
		openNotes = new Set(sectionNotes.map((n) => n.section));
		layoutDraftKey = draftKey;
	});

	// Right after switching songs the draft still holds the last song's boxes
	// until the effect above runs, so everything reads this instead.
	const activeDraft = $derived(
		layoutDraftKey === draftKey ? layoutDraft : null
	);

	// The charted key ("A major"), from the first section that has one.
	const chartedKey = $derived(
		song?.sections.find((section) => section.keyLabel)?.keyLabel ?? null
	);
	const chartedTonic = $derived(chartedKey?.split(" ")[0] ?? null);
	const chartedMode = $derived(chartedKey?.split(" ").slice(1).join(" ") ?? "");
	// Every key in the charted mode, for the key dropdown.
	const keyOptions = $derived(
		chartedKey ? NOTE_NAMES.map((note) => `${note} ${chartedMode}`) : []
	);
	const keyToSave = $derived(
		keyDraft && keyDraft !== chartedKey ? keyDraft : ""
	);
	// The song's chords moved into the chosen key, section by section.
	const altChords = $derived.by(() => {
		if (!song || !chartedTonic || !keyToSave) return undefined;
		const shift =
			noteNameToPitchClass(keyToSave.split(" ")[0]) -
			noteNameToPitchClass(chartedTonic);
		const move = (pitchClass: number) => (pitchClass + shift + 12) % 12;
		return song.sections.map((section) =>
			section.parsedProgression.map((chord) =>
				formatChordName({
					...chord,
					rootPitchClass: move(chord.rootPitchClass),
					...(chord.bassPitchClass !== undefined
						? { bassPitchClass: move(chord.bassPitchClass) }
						: {})
				})
			)
		);
	});

	const adjustments = $derived<EyeAdjustment[]>(
		baseline && activeDraft ? layoutAdjustments(baseline, activeDraft) : []
	);
	// The song split by progression: as the matcher had it, then as edited
	// when that differs.
	const shareBars = $derived.by(() => {
		if (!song || !baseline || !activeDraft) return [];
		const bars = [
			{
				label: "Matcher",
				segments: matchLabels(song, baseline, coreProgressionsData)
					.shareSegments
			}
		];
		if (!layoutsMatch(baseline, activeDraft))
			bars.push({
				label: "Edited",
				segments: matchLabels(song, activeDraft, coreProgressionsData)
					.shareSegments
			});
		return bars;
	});

	const commentsToSave = $derived(
		commentsForSaving(commentsDraft, adjustments)
	);

	const setDetail = (adjustment: EyeAdjustment, change: EyeDetails) =>
		(commentsDraft = withComment(commentsDraft, adjustment, change));

	const toggleCue = (adjustment: EyeAdjustment, cue: EyeCue, on: boolean) => {
		const current = commentOn(commentsDraft, adjustment)?.cues ?? [];
		setDetail(adjustment, {
			cues: on
				? [...current.filter((c) => c !== cue), cue]
				: current.filter((c) => c !== cue)
		});
	};

	const sectionNotesToSave = $derived(sectionNotesForSaving(sectionNotesDraft));

	const dirty = $derived.by(() => {
		if (!activeDraft || !autoLayout) return false;
		if (!freshLabel)
			return (
				!layoutsMatch(activeDraft, autoLayout) ||
				noteDraft.trim() !== "" ||
				chordIssueDraft !== "" ||
				lyricsDraft ||
				keyToSave !== "" ||
				sectionNotesToSave.length > 0
			);
		return (
			!layoutsMatch(activeDraft, freshLabel.expected) ||
			noteDraft.trim() !== freshLabel.note ||
			chordIssueDraft !== (freshLabel.chordIssue ?? "") ||
			lyricsDraft !== (freshLabel.lyricsWouldHelp ?? false) ||
			keyToSave !== (freshLabel.key ?? "") ||
			JSON.stringify(sectionNotesToSave) !==
				JSON.stringify(freshLabel.sectionNotes ?? []) ||
			(adjustments.length > 0 &&
				JSON.stringify(commentsToSave) !== JSON.stringify(freshLabel.comments))
		);
	});

	// How the matcher does today against the saved label.
	const matcherNowRight = $derived(
		freshLabel && freshLabel.verdict !== "skip" && autoLayout
			? layoutsMatch(autoLayout, freshLabel.expected)
			: null
	);

	// ---- queues ------------------------------------------------------------

	const knownKeys = $derived(new Set(coverage.songs.map((s) => s.songKey)));
	const randomPool = $derived<ReviewPoolSong[]>(
		coverage.songs
			.map((s) => ({ songKey: s.songKey, rank: eyeSampleRank(s.songKey) }))
			.sort((a, b) => a.rank.localeCompare(b.rank))
			.map(({ songKey }) => ({
				songKey,
				reason: "Random sample of every song"
			}))
	);
	const popular = $derived(popularPool(coverage.songs));
	const problematic = $derived(
		problematicPool(
			problematicSongs,
			coverage.allSongsCoverageResult?.songCoverages ?? null
		)
	);
	// Songs flagged as tricky before this tool existed. Some notes are about
	// the old matcher and may no longer hold.
	const flagged: ReviewPoolSong[] = trickySongsToMatchCorrectly.map((s) => ({
		songKey: s.id,
		reason: s.chordMatchingChallenges
	}));
	const poolSongs = (pool: Pool): ReviewPoolSong[] =>
		({ random: randomPool, popular, problematic, flagged })[pool];
	const flaggedLeft = $derived(
		flagged.filter((s) => knownKeys.has(s.songKey) && !labels.has(s.songKey))
			.length
	);

	const poolReason = $derived(
		openedFrom && openedFrom.songKey === songKey
			? poolSongs(openedFrom.pool).find((s) => s.songKey === songKey)?.reason
			: undefined
	);
	const knownIssue = $derived(problematicSongs.find((s) => s.id === songKey));
	// A hand-written chart from before the dataset went UG-only. Not applied;
	// shown so an issue found earlier isn't rediscovered from scratch.
	const handCorrection = $derived(
		handCorrectedSongs.find((s) => s.id === songKey)
	);
	const flaggedNote = $derived(
		trickySongsToMatchCorrectly.find((s) => s.id === songKey)
			?.chordMatchingChallenges
	);

	// Marks songs already in a hand-made list in search results; any other
	// song can still be opened and labelled (saved with source "picked").
	const flaggedKeys = new Set(flagged.map((s) => s.songKey));
	const problematicKeys = new Set(problematicSongs.map((s) => s.id));
	const searchTag = (s: { songKey: string }): string | undefined => {
		const label = labels.get(s.songKey);
		if (label) return `labelled: ${label.verdict}`;
		if (flaggedKeys.has(s.songKey)) return "flagged";
		if (problematicKeys.has(s.songKey)) return "known issue";
		return undefined;
	};

	const confirmLeave = (): boolean =>
		!dirty ||
		confirm("You have unsaved changes on this song. Leave without saving?");

	const openSong = (key: string, pool?: Pool) => {
		if (key === songKey) return;
		openedFrom = pool ? { songKey: key, pool } : null;
		void goto(`${page.url.pathname}?song=${encodeURIComponent(key)}`, {
			noScroll: true,
			keepFocus: true
		});
		window.scrollTo({ top: 0 });
	};

	const pickSong = (key: string) => {
		if (confirmLeave()) openSong(key);
	};

	// The next unlabelled song in `pool` after the current one, wrapping.
	const nextSong = (pool: Pool) => {
		const list = poolSongs(pool);
		const startAt = songKey
			? list.findIndex((s) => s.songKey === songKey) + 1
			: 0;
		lastPool = pool;
		for (let offset = 0; offset < list.length; offset++) {
			const candidate = list[(startAt + offset) % list.length];
			if (
				candidate.songKey !== songKey &&
				knownKeys.has(candidate.songKey) &&
				!labels.has(candidate.songKey)
			) {
				openSong(candidate.songKey, pool);
				return;
			}
		}
		actionError = `Nothing left in the ${POOL_NAMES[pool]} queue.`;
	};

	const goNext = (pool: Pool) => {
		if (confirmLeave()) nextSong(pool);
	};

	// ---- saving ------------------------------------------------------------

	const save = async (skipReason?: EyeSkipReason): Promise<boolean> => {
		if (!songKey || !reviewer || !activeDraft || !baseline) return false;
		const corrected = !skipReason && adjustments.length > 0;
		const label: Omit<EyeLabel, "at"> = {
			songKey,
			verdict: skipReason ? "skip" : corrected ? "corrected" : "correct",
			...(skipReason ? { skipReason } : {}),
			chordsFingerprint: fingerprint,
			auto: baseline,
			expected: skipReason ? baseline : activeDraft,
			note: noteDraft.trim(),
			...(chordIssueDraft ? { chordIssue: chordIssueDraft } : {}),
			...(lyricsDraft ? { lyricsWouldHelp: true } : {}),
			...(keyToSave ? { key: keyToSave } : {}),
			comments: corrected ? commentsToSave : [],
			sectionNotes: sectionNotesToSave,
			source:
				freshLabel?.source ??
				(openedFrom?.songKey === songKey ? openedFrom.pool : "picked"),
			by: reviewer
		};
		busy = true;
		actionError = "";
		try {
			const res = await fetch(API, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(label)
			});
			if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
			const saved: EyeLabel = await res.json();
			labels = new Map(labels).set(saved.songKey, saved);
			return true;
		} catch (err) {
			actionError = err instanceof Error ? err.message : String(err);
			return false;
		} finally {
			busy = false;
		}
	};

	const saveAndNext = async (skipReason?: EyeSkipReason) => {
		if (await save(skipReason)) nextSong(lastPool);
	};

	const skipWithNote = () => {
		if (!noteDraft.trim()) {
			actionError = "Write why you're skipping in the song note first.";
			document.getElementById("song-note")?.focus();
			return;
		}
		saveAndNext("see-note");
	};

	const removeLabel = async () => {
		if (!songKey || !confirm("Remove this song's label?")) return;
		busy = true;
		actionError = "";
		try {
			const res = await fetch(`${API}?song=${encodeURIComponent(songKey)}`, {
				method: "DELETE"
			});
			if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
			const next = new Map(labels);
			next.delete(songKey);
			labels = next;
		} catch (err) {
			actionError = err instanceof Error ? err.message : String(err);
		} finally {
			busy = false;
		}
	};

	// ---- progress ----------------------------------------------------------

	const tally = $derived.by(() => {
		const all = [...labels.values()];
		const count = (pick: (label: EyeLabel) => boolean) =>
			all.filter(pick).length;
		const random = all.filter(
			(label) => label.source === "random" && label.verdict !== "skip"
		);
		return {
			total: all.length,
			correct: count((label) => label.verdict === "correct"),
			corrected: count((label) => label.verdict === "corrected"),
			skipped: count((label) => label.verdict === "skip"),
			random: random.length,
			randomCorrect: random.filter((label) => label.verdict === "correct")
				.length
		};
	});

	const recentLabels = $derived(
		[...labels.values()].sort((a, b) => b.at.localeCompare(a.at))
	);
	// Each verdict's color, shared by the timeline dots and the columns.
	const LABEL_COLUMNS = [
		{ verdict: "correct", title: "Matcher right", color: "#4ade80" },
		{ verdict: "corrected", title: "Corrected", color: "#fbbf24" },
		{ verdict: "skip", title: "Skipped", color: "#71717a" }
	] as const;
	const verdictColor = (verdict: string): string =>
		LABEL_COLUMNS.find((c) => c.verdict === verdict)?.color ?? "#71717a";
	// Spans every song in the dataset, so trends read against the whole range.
	const datasetYears = $derived(
		yearDomainOf(coverage.songs.map((s) => s.year))
	);
	const songsByKey = $derived(
		new Map(coverage.songs.map((s) => [s.songKey, s]))
	);
	const labelledTimeline = $derived(
		datedBeeswarmSongs(
			recentLabels.map((label) => label.songKey),
			(key) => songsByKey.get(key),
			(key) => verdictColor(labels.get(key)?.verdict ?? "")
		)
	);
	const labelsByVerdict = $derived(
		LABEL_COLUMNS.map((column) => ({
			...column,
			labels: recentLabels.filter((label) => label.verdict === column.verdict)
		}))
	);
	const openLabelled = (key: string) => {
		if (key !== songKey && !confirmLeave()) return;
		view = "label";
		openSong(key);
	};

	const compareRegions = $derived(
		adjustments.map(({ section, start, length, was }) => ({
			section,
			start,
			length,
			spans: was
		}))
	);
	const sectionNoteOf = (section: number): EyeSectionNote | undefined =>
		sectionNotesDraft.find((n) => n.section === section);
	const toggleNote = (section: number) => {
		const next = new Set(openNotes);
		if (next.has(section)) {
			next.delete(section);
			// Closing the form drops what was in it.
			sectionNotesDraft = sectionNotesDraft.filter(
				(n) => n.section !== section
			);
			openNotes = next;
		} else {
			next.add(section);
			openNotes = next;
			void tick().then(() =>
				document.getElementById(`section-note-${section}`)?.focus()
			);
		}
	};

	const chordsIn = (adjustment: EyeAdjustment): string =>
		song?.sections[adjustment.section]?.romanTokens
			.slice(adjustment.start, adjustment.start + adjustment.length)
			.join(" ") ?? "";
	const listenUrl = $derived(
		song
			? `https://www.youtube.com/results?search_query=${encodeURIComponent(`${song.artists.join(" ")} ${song.title}`)}`
			: ""
	);
</script>

<svelte:head>
	<title>Musician's Eye · Harmony</title>
	<link
		rel="stylesheet"
		href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap"
	/>
</svelte:head>

<svelte:window
	onbeforeunload={(e) => {
		if (dirty) e.preventDefault();
	}}
/>

<div class="review-page" style="--top-nav-height: {TOP_NAV_HEIGHT};">
	<TopNavBar showSearch={false} />

	<div class="content">
		<header class="page-header">
			<h1>Musician's Eye</h1>
			<p class="muted">
				Would a musician box this song's chords the way the matcher did? If so,
				say so; if not, fix the boxes and say why. Labels are saved to
				<code>src/data/musicians-eye/&lt;song&gt;.json</code> and the matcher is
				measured against them with <code>npm run eye:eval</code>. They don't
				change the map or the charts.
			</p>
		</header>

		<section class="progress" aria-label="Progress">
			{#if labelsLoaded}
				<span><strong>{tally.total}</strong> labelled</span>
				<span>{tally.correct} matcher right</span>
				<span>{tally.corrected} corrected</span>
				<span>{tally.skipped} skipped</span>
				<span class="muted"
					>Random sample: matcher right on {tally.randomCorrect} of {tally.random}{tally.random
						? ` (${Math.round((tally.randomCorrect / tally.random) * 100)}%)`
						: ""}</span
				>
			{:else}
				<span class="muted">Loading labels…</span>
			{/if}
		</section>

		<nav class="tabs" aria-label="View">
			<button
				type="button"
				class:active={view === "label"}
				aria-current={view === "label" ? "page" : undefined}
				onclick={() => (view = "label")}>Label</button
			>
			<button
				type="button"
				class:active={view === "labelled"}
				aria-current={view === "labelled" ? "page" : undefined}
				onclick={() => (view = "labelled")}
				>Labelled songs{labelsLoaded ? ` (${tally.total})` : ""}</button
			>
		</nav>

		{#if view === "label"}
			<div class="picker">
				<label class="as">
					Labelling as
					<select
						value={reviewer ?? ""}
						onchange={(e) => chooseReviewer(e.currentTarget.value)}
					>
						<option value="" disabled>choose…</option>
						{#each REVIEWERS as name (name)}
							<option value={name}>{name}</option>
						{/each}
					</select>
				</label>
				{#each POOLS as pool (pool)}
					<button
						type="button"
						disabled={coverage.songs.length === 0 || !labelsLoaded}
						onclick={() => goNext(pool)}
						>Next {POOL_NAMES[pool]}{pool === "flagged" && labelsLoaded
							? ` (${flaggedLeft})`
							: ""}</button
					>
				{/each}
				<div class="search">
					<SongSelectDropdown
						songs={coverage.baseList}
						selectedSong={song}
						selectedKey={songKey ?? ""}
						bind:searchQuery
						onSelectedKeyChange={pickSong}
						tagOf={searchTag}
					/>
				</div>
			</div>
			<p class="muted small">
				Random gives an honest measure of how often the matcher is right.
				Popular covers the songs readers know. Likely wrong finds problems
				fastest{coverage.allSongsCoverageResult
					? ""
					: " (still working out which songs those are; known issues come first)"}.
				Flagged are songs noted as tricky before this page existed. Search finds
				any song in the dataset; songs already labelled or on a hand-made list
				are tagged and listed first.
			</p>

			{#if actionError || coverage.loadError}
				<p class="error">{actionError || coverage.loadError}</p>
			{/if}

			{#if !songKey}
				<p class="muted">Pick a queue, or search for a song.</p>
			{:else if coverage.loading || !labelsLoaded}
				<p class="muted">Loading song…</p>
			{:else if !song || !autoLayout}
				<p class="error">No song "{songKey}" in songs.json.</p>
			{:else if !activeDraft}
				<p class="muted">Loading song…</p>
			{:else}
				<article class="song">
					<header class="song-header">
						<div class="title-row">
							<h2>{song.title}</h2>
							{#if chartedKey}
								<label class="key-select muted">
									Key
									<select
										value={keyDraft || chartedKey}
										onchange={(e) => (keyDraft = e.currentTarget.value)}
									>
										{#each keyOptions as option (option)}
											<option value={option}
												>{option}{option === chartedKey
													? " (charted)"
													: ""}</option
											>
										{/each}
									</select>
								</label>
							{/if}
						</div>
						<p class="muted">
							{song.artists.join(", ")}{song.year
								? ` · ${Math.floor(song.year)}`
								: ""} · <code>{songKey}</code> ·
							<a href={listenUrl} target="_blank" rel="noreferrer">listen</a> ·
							{#if ugUrl}
								<a href={ugUrl} target="_blank" rel="noreferrer"
									>Ultimate Guitar</a
								> ·
							{:else if ugUrl === null}
								<span class="error">no Ultimate Guitar link (bug?)</span> ·
							{/if}
							<a href="/demo/review/?song={encodeURIComponent(songKey)}"
								>fix chords</a
							>
						</p>
						<p class="pills">
							{#if freshLabel}
								<span
									class="pill"
									class:approved={freshLabel.verdict === "correct"}
									class:edited={freshLabel.verdict === "corrected"}
									>{freshLabel.verdict === "correct"
										? "matcher right"
										: freshLabel.verdict === "corrected"
											? "corrected"
											: `skipped: ${freshLabel.skipReason === "bad-chords" ? "chords wrong" : freshLabel.skipReason === "see-note" ? "see note" : "can't tell"}`}
									· {freshLabel.by}</span
								>
								{#if freshLabel.verdict === "corrected" && matcherNowRight}
									<span class="pill approved">matcher now gets this right</span>
								{:else if freshLabel.verdict === "correct" && matcherNowRight === false}
									<span class="pill stale"
										>matcher no longer gets this right</span
									>
								{/if}
							{:else if savedLabel}
								<span class="pill stale"
									>chords changed since this was labelled; label again</span
								>
							{:else}
								<span class="pill">not labelled</span>
							{/if}
							{#if dirty}<span class="unsaved">unsaved changes</span>{/if}
						</p>
						<div class="share-bars">
							{#each shareBars as bar (bar.label)}
								<div class="share-bar">
									{#if shareBars.length > 1}<span class="share-label muted"
											>{bar.label}</span
										>{/if}
									<ProgressionShareBar segments={bar.segments} />
								</div>
							{/each}
						</div>
					</header>
					{#if flaggedNote}
						<p class="issue">
							Flagged earlier (may be out of date): {flaggedNote}
							{#if !noteDraft.trim()}
								<button
									type="button"
									class="link"
									onclick={() => (noteDraft = flaggedNote)}
									>use as my note</button
								>
							{/if}
						</p>
					{/if}
					{#if handCorrection}
						<details class="issue">
							<summary>
								Hand-corrected earlier (not applied; the data uses UG's chords){handCorrection.technicalNotes
									? `: ${handCorrection.technicalNotes}`
									: ""}
							</summary>
							{#if handCorrection.keyAdjustment}
								<p>
									Key: chords are relative to {handCorrection.keyAdjustment
										.chordsRelativeToKey}{handCorrection.keyAdjustment
										.transposeToKey
										? `, transposed to ${handCorrection.keyAdjustment.transposeToKey}`
										: ""}{handCorrection.keyAdjustment.scale
										? ` ${handCorrection.keyAdjustment.scale}`
										: ""}
								</p>
							{/if}
							{#if handCorrection.correctedSongContents}
								<ul class="hand-sections">
									{#each handCorrection.correctedSongContents.sections as section, i (i)}
										<li>
											<span class="muted"
												>{section.name} ({section.key} {section.scale}):</span
											>
											<code>{section.romanTokens.join(" ")}</code>
										</li>
									{/each}
								</ul>
							{/if}
						</details>
					{/if}
					{#if knownIssue}
						<p class="issue">
							Known issue: {knownIssue.chordProgressionIssues}
						</p>
					{:else if poolReason && !flaggedNote}
						<p class="muted small">Why this song: {poolReason}</p>
					{/if}

					<section class="panel">
						<MatchEditor
							{song}
							bind:layout={
								() => activeDraft, (layout) => (layoutDraft = layout)
							}
							coreProgressions={coreProgressionsData}
							{altChords}
							autoLayout={baseline ?? undefined}
							compareLayout={baseline ?? undefined}
							{compareRegions}
						>
							{#snippet sectionActions(si)}
								<button
									type="button"
									class="note-toggle"
									class:active={openNotes.has(si)}
									onclick={() => toggleNote(si)}
									>{openNotes.has(si) ? "Remove note" : "Note"}</button
								>
							{/snippet}
							{#snippet belowSection(si)}
								{#if openNotes.has(si)}
									<div class="adjustment section-note">
										<p class="where">Note on this section</p>
										<div class="why">
											<input
												id="section-note-{si}"
												type="text"
												placeholder="What's worth knowing here? (optional)"
												value={sectionNoteOf(si)?.text ?? ""}
												oninput={(e) =>
													(sectionNotesDraft = withSectionNote(
														sectionNotesDraft,
														si,
														{ text: e.currentTarget.value }
													))}
											/>
											<select
												aria-label="Kind"
												value={sectionNoteOf(si)?.kind ?? ""}
												onchange={(e) =>
													(sectionNotesDraft = withSectionNote(
														sectionNotesDraft,
														si,
														{
															kind:
																(e.currentTarget.value as EyeCorrectionKind) ||
																undefined
														}
													))}
											>
												<option value="">Kind (optional)</option>
												{#each EYE_CORRECTION_KINDS as option (option.value)}
													<option value={option.value}>{option.label}</option>
												{/each}
											</select>
											{#if sectionNoteOf(si)?.kind === "chords" || sectionNoteOf(si)?.chordIssue}
												<select
													aria-label="Chord issue"
													value={sectionNoteOf(si)?.chordIssue ?? ""}
													onchange={(e) =>
														(sectionNotesDraft = withSectionNote(
															sectionNotesDraft,
															si,
															{
																chordIssue:
																	(e.currentTarget.value as EyeChordIssue) ||
																	undefined
															}
														))}
												>
													<option value="">Chord issue (optional)</option>
													{#each EYE_CHORD_ISSUES as option (option.value)}
														<option value={option.value}>{option.label}</option>
													{/each}
												</select>
											{/if}
										</div>
									</div>
								{/if}
								{#each adjustments.filter((a) => a.section === si) as adjustment (`${adjustment.start}:${adjustment.length}`)}
									{@const comment = commentOn(commentsDraft, adjustment)}
									<div class="adjustment">
										<p class="where">
											Chords {adjustment.start + 1}–{adjustment.start +
												adjustment.length}
											<code>{chordsIn(adjustment)}</code>
											<span class="muted"
												>· matcher: {describeSpans(adjustment.was)}</span
											>
										</p>
										<div class="why">
											<input
												type="text"
												placeholder="Why did you change this? (optional)"
												value={commentOn(commentsDraft, adjustment)?.text ?? ""}
												oninput={(e) =>
													(commentsDraft = withComment(
														commentsDraft,
														adjustment,
														{
															text: e.currentTarget.value
														}
													))}
											/>
											<select
												aria-label="Kind of correction"
												value={commentOn(commentsDraft, adjustment)?.kind ?? ""}
												onchange={(e) =>
													(commentsDraft = withComment(
														commentsDraft,
														adjustment,
														{
															kind:
																(e.currentTarget.value as EyeCorrectionKind) ||
																undefined
														}
													))}
											>
												<option value="">Kind of correction (optional)</option>
												{#each EYE_CORRECTION_KINDS as option (option.value)}
													<option value={option.value}>{option.label}</option>
												{/each}
											</select>
										</div>
										<div class="details">
											<label>
												<input
													type="checkbox"
													checked={comment?.autoAcceptable ?? false}
													onchange={(e) =>
														setDetail(adjustment, {
															autoAcceptable: e.currentTarget.checked
														})}
												/>
												Matcher's version is also acceptable
											</label>
											<label>
												<input
													type="checkbox"
													checked={comment?.listeningChanged ?? false}
													onchange={(e) =>
														setDetail(adjustment, {
															listeningChanged: e.currentTarget.checked
														})}
												/>
												Had to hear the song to box this
											</label>
											<label>
												<input
													type="checkbox"
													checked={comment?.lyricsWouldHelp ?? false}
													onchange={(e) =>
														setDetail(adjustment, {
															lyricsWouldHelp: e.currentTarget.checked
														})}
												/>
												Seeing lyrics would have helped
											</label>
											<span class="cues">
												<span class="muted">What I went by:</span>
												{#each EYE_CUES as cue (cue.value)}
													<label>
														<input
															type="checkbox"
															checked={comment?.cues?.includes(cue.value) ??
																false}
															onchange={(e) =>
																toggleCue(
																	adjustment,
																	cue.value,
																	e.currentTarget.checked
																)}
														/>
														{cue.label}
													</label>
												{/each}
											</span>
											{#if leavesChordsUnboxed(adjustment) || comment?.unboxed}
												<select
													aria-label="Why left unboxed (optional)"
													value={comment?.unboxed ?? ""}
													onchange={(e) =>
														setDetail(adjustment, {
															unboxed:
																(e.currentTarget.value as EyeUnboxedReason) ||
																undefined
														})}
												>
													<option value="">Why left unboxed (optional)</option>
													{#each EYE_UNBOXED_REASONS as option (option.value)}
														<option value={option.value}>{option.label}</option>
													{/each}
												</select>
											{/if}
											{#if comment?.kind === "chords" || comment?.chordIssue}
												<select
													aria-label="Chord issue (optional)"
													value={comment?.chordIssue ?? ""}
													onchange={(e) =>
														setDetail(adjustment, {
															chordIssue:
																(e.currentTarget.value as EyeChordIssue) ||
																undefined
														})}
												>
													<option value="">Chord issue (optional)</option>
													{#each EYE_CHORD_ISSUES as option (option.value)}
														<option value={option.value}>{option.label}</option>
													{/each}
												</select>
											{/if}
										</div>
									</div>
								{/each}
							{/snippet}
						</MatchEditor>
					</section>

					<section class="panel">
						<label class="field column">
							<span class="muted">Note on this song (optional)</span>
							<textarea
								id="song-note"
								class="notes"
								rows="2"
								bind:value={noteDraft}
								placeholder="What did the matcher miss, or what makes this song hard? If it's right but was close, say what else you'd accept."
							></textarea>
						</label>
						<div class="song-fields">
							<label class="field">
								<span class="muted">Chord issue (optional)</span>
								<select bind:value={chordIssueDraft}>
									<option value="">None</option>
									{#each EYE_CHORD_ISSUES as option (option.value)}
										<option value={option.value}>{option.label}</option>
									{/each}
								</select>
							</label>
							<label class="field">
								<input type="checkbox" bind:checked={lyricsDraft} />
								<span class="muted">Seeing lyrics would have helped</span>
							</label>
						</div>
						<div class="actions">
							<button
								type="button"
								class={adjustments.length > 0 ? "primary" : "approve"}
								disabled={busy || !reviewer || (freshLabel !== null && !dirty)}
								onclick={() => saveAndNext()}
								>{adjustments.length > 0
									? "Save correction"
									: "Matcher is right"} · next {POOL_NAMES[lastPool]}</button
							>
							<button
								type="button"
								disabled={busy || !reviewer || (freshLabel !== null && !dirty)}
								onclick={() => save()}>Save and stay</button
							>
							{#if adjustments.length > 0}
								<button
									type="button"
									disabled={busy}
									onclick={() => (layoutDraft = baseline)}
									>Undo my corrections</button
								>
							{/if}
							<span class="spacer"></span>
							<button
								type="button"
								disabled={busy || !reviewer}
								title="The chords themselves are wrong, so the boxes can't be judged"
								onclick={() => saveAndNext("bad-chords")}
								>Skip: chords wrong</button
							>
							<button
								type="button"
								disabled={busy || !reviewer}
								title="More than one boxing is fair, or you can't tell without hearing it"
								onclick={() => saveAndNext("ambiguous")}
								>Skip: can't tell</button
							>
							<button
								type="button"
								disabled={busy || !reviewer}
								title="Skip for a reason written in the song note"
								onclick={skipWithNote}>Skip: see note</button
							>
							{#if savedLabel}
								<button type="button" disabled={busy} onclick={removeLabel}
									>Remove label</button
								>
							{/if}
						</div>
						{#if !reviewer}
							<p class="muted small">Choose who's labelling to save.</p>
						{/if}
					</section>
				</article>
			{/if}
		{:else if !labelsLoaded}
			<p class="muted">Loading labels…</p>
		{:else if recentLabels.length === 0}
			<p class="muted">No songs labelled yet.</p>
		{:else}
			<section class="panel">
				<div class="timeline-head">
					<h3>Labelled songs by release year</h3>
					<span class="legend">
						{#each labelsByVerdict as column (column.verdict)}
							<span
								><span class="swatch" style:background={column.color}
								></span>{column.title}</span
							>
						{/each}
					</span>
				</div>
				{#if datasetYears && labelledTimeline.length > 0}
					<ClusterYearBeeswarm
						songs={labelledTimeline}
						yearDomain={datasetYears}
						maxSongCount={labelledTimeline.length}
						onSelectSong={openLabelled}
					/>
					<p class="muted small">
						Axis spans the whole dataset ({Math.floor(
							datasetYears.min
						)}–{Math.floor(datasetYears.max)}).
						{#if labelledTimeline.length < recentLabels.length}
							{recentLabels.length - labelledTimeline.length} labelled songs have
							no release year and aren't shown.
						{/if}
						Click a dot to open the song.
					</p>
				{:else}
					<p class="muted small">
						{coverage.loading ? "Loading songs…" : "No release years to plot."}
					</p>
				{/if}
			</section>
			<div class="label-columns">
				{#each labelsByVerdict as column (column.verdict)}
					<section class="panel">
						<header class="column-head" style:--verdict-color={column.color}>
							<span class="column-count">{column.labels.length}</span>
							<h3>{column.title}</h3>
						</header>
						{#if column.labels.length === 0}
							<p class="muted small">None yet.</p>
						{:else}
							<ul class="labelled">
								{#each column.labels as label (label.songKey)}
									<li>
										<button
											type="button"
											class="link"
											onclick={() => openLabelled(label.songKey)}
											>{label.songKey}</button
										>
										{#if label.skipReason}
											<span class="pill">{label.skipReason}</span>
										{/if}
										{#if label.note}
											<span class="muted note">{label.note}</span>
										{/if}
									</li>
								{/each}
							</ul>
						{/if}
					</section>
				{/each}
			</div>
		{/if}
	</div>
</div>

<style>
	.content {
		max-width: 72rem;
		margin: 0 auto;
		padding: 1.5rem 12px 5rem;
		display: flex;
		flex-direction: column;
		gap: 1.25rem;
	}

	h1,
	h2,
	h3,
	p {
		margin: 0;
	}

	h1 {
		font-size: 1.125rem;
	}

	h2 {
		font-size: 1.05rem;
	}

	h3 {
		font-size: 0.85rem;
	}

	code {
		color: #d4d4d8;
	}

	a {
		color: #a5b4fc;
	}

	.title-row {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		flex-wrap: wrap;
	}

	.key-select {
		display: flex;
		align-items: center;
		gap: 0.375rem;
	}

	.page-header,
	.song-header {
		display: flex;
		flex-direction: column;
		gap: 0.375rem;
	}

	.muted {
		font-size: 0.75rem;
		color: #a1a1aa;
	}

	.small {
		font-size: 0.7rem;
	}

	.error {
		font-size: 0.75rem;
		color: #fca5a5;
	}

	.progress {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.375rem 1.5rem;
		padding: 0.75rem;
		border: 1px solid #27272a;
		border-radius: 0.5rem;
		font-size: 0.75rem;
	}

	.picker {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
	}

	.as {
		margin-right: 0.5rem;
		font-size: 0.75rem;
		color: #d4d4d8;
	}

	.search {
		flex: 1;
		min-width: 16rem;
	}

	.song {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.pills {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
	}

	.share-bars {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		max-width: 40rem;
	}

	.share-bar {
		display: grid;
		grid-template-columns: auto 1fr;
		align-items: start;
		gap: 0.75rem;
	}

	.share-bar:only-child {
		grid-template-columns: 1fr;
	}

	.share-label {
		width: 3.5rem;
		font-size: 0.65rem;
		line-height: 0.625rem;
	}

	.unsaved {
		font-size: 0.7rem;
		color: #fbbf24;
	}

	.issue {
		padding: 0.5rem 0.75rem;
		border-left: 3px solid #f59e0b;
		background: #1c1408;
		font-size: 0.75rem;
		color: #fde68a;
	}

	.issue summary {
		cursor: pointer;
	}

	.hand-sections {
		margin: 0.375rem 0 0;
		padding-left: 1rem;
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
	}

	.panel {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 0.75rem;
		padding: 0.875rem;
		border: 1px solid #27272a;
		border-radius: 0.5rem;
		background: #0c0c0f;
	}

	.adjustment {
		display: flex;
		flex-direction: column;
		gap: 0.375rem;
		padding: 0.5rem 0.625rem;
		border-left: 3px solid #f59e0b;
		background: #111114;
		font-size: 0.75rem;
	}

	.where code {
		margin: 0 0.5rem;
	}

	.section-note {
		border-left-color: #6366f1;
	}

	.note-toggle {
		font-size: 0.65rem;
		padding: 0.125rem 0.4rem;
	}

	.why {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	.why input {
		flex: 1;
		min-width: 14rem;
	}

	.details {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.75rem;
		margin-top: 0.375rem;
		font-size: 0.75rem;
	}

	.details label,
	.cues {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
	}

	.cues {
		flex-wrap: wrap;
		gap: 0.25rem 0.5rem;
	}

	.field {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.song-fields {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1.25rem;
	}

	.field.column {
		flex-direction: column;
		align-items: stretch;
		gap: 0.25rem;
	}

	.notes {
		width: 100%;
		box-sizing: border-box;
		resize: vertical;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
	}

	.spacer {
		flex: 1;
	}

	.labelled {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		font-size: 0.75rem;
	}

	.labelled li {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.125rem;
		min-width: 0;
	}

	.labelled button.link {
		text-align: left;
	}

	.labelled li + li {
		padding-top: 0.25rem;
		border-top: 1px solid #1f1f23;
	}

	.column-head {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
		padding-bottom: 0.5rem;
		border-bottom: 1px solid #27272a;
	}

	.column-head {
		border-bottom-color: var(--verdict-color);
	}

	.column-count {
		font-size: 1.5rem;
		font-weight: 600;
		line-height: 1;
		color: var(--verdict-color);
	}

	.timeline-head {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.5rem;
	}

	.legend {
		display: flex;
		gap: 0.75rem;
		font-size: 0.7rem;
		color: #a1a1aa;
	}

	.swatch {
		display: inline-block;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		margin-right: 0.3rem;
	}

	.label-columns {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
		gap: 0.75rem;
		align-items: start;
	}

	.tabs {
		display: flex;
		gap: 0.25rem;
		border-bottom: 1px solid #27272a;
	}

	.tabs button {
		background: none;
		border: none;
		border-bottom: 2px solid transparent;
		margin-bottom: -1px;
		padding: 0.375rem 0.75rem;
		color: #a1a1aa;
		font-size: 0.8rem;
		cursor: pointer;
	}

	.tabs button.active {
		color: #e4e4e7;
		border-bottom-color: #a5b4fc;
	}

	.note {
		max-width: 100%;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	:global(.review-page button.link) {
		background: none;
		border: none;
		padding: 0 0.25rem;
		color: #a5b4fc;
		text-decoration: underline;
	}
</style>
