<script lang="ts">
	import "./review.css";
	import { onMount } from "svelte";
	import { goto } from "$app/navigation";
	import { page } from "$app/state";
	import coreProgressionsData from "$data/core-progressions.js";
	import TopNavBar from "../../../chord-search-demo/top-nav-bar/TopNavBar.svelte";
	import { TOP_NAV_HEIGHT } from "../../../chord-search-demo/constants.js";
	import { createAllSongsCoverageState } from "../define-chord-progression/compute-coverage-of-all-songs/createAllSongsCoverageState.svelte.js";
	import SongSelectDropdown from "../define-chord-progression/components/SongSelectDropdown.svelte";
	import { matchSongV2 } from "../match-algo-v2/match-algo-v2-logic/matchSongV2.js";
	import { DEFAULT_WEIGHTS } from "../match-algo-v2/match-algo-v2-logic/weights.js";
	import { layoutFromSpans } from "../match-algo-v2/match-algo-v2-logic/overrideSpans.js";
	import {
		fetchRawAllSongInputs,
		findGroupedSongByKey
	} from "../../../data/songBrowserData.js";
	import { problematicSongs } from "../../../data/hand-reviewed-songs.js";
	import type { CorrectedSongContents } from "../../../data/hand-corrected-songs.js";
	import type { SongInput } from "../../../chord-processing/types.js";
	import {
		chordContentsEqual,
		matchLayoutsEqual,
		REVIEWERS,
		songChordsFingerprint,
		type MatchLayout,
		type Reviewer,
		type SongReview
	} from "../../../data/songReview.js";
	import { usableMatchLayout } from "../../../data/songReviews.js";
	import ChordEditor from "./components/ChordEditor.svelte";
	import MatchEditor from "./components/MatchEditor.svelte";
	import SongSheet from "./components/SongSheet.svelte";
	import type { ReviewSummaryEntry } from "./api/+server.js";
	import type { ReviewAction, ReviewTarget } from "./reviewActions.js";
	import {
		assignedReviewer,
		nextFromPool,
		popularPool,
		problematicPool,
		remainingInPool,
		type ReviewPool
	} from "./reviewPools.js";
	import {
		baselineSong,
		contentsFromSong,
		indexInputsBySong,
		songFromContents
	} from "./reviewSong.js";

	const API = "/demo/review/api/";
	const REVIEWER_STORAGE_KEY = "harmony-review-reviewer-name";
	const coreProgressions = coreProgressionsData;

	const coverage = createAllSongsCoverageState();

	let reviewer = $state<Reviewer | null>(null);
	let rawBySong = $state.raw<Map<string, SongInput[]> | null>(null);
	let rawError = $state("");
	let summary = $state.raw<Map<string, ReviewSummaryEntry>>(new Map());
	let summaryLoaded = $state(false);
	let review = $state.raw<SongReview | null>(null);
	let reviewLoadedFor = $state<string | null>(null);
	let busy = $state(false);
	let actionError = $state("");
	let skipped = $state.raw<Set<string>>(new Set());
	let lastPool = $state<ReviewPool | null>(null);
	let searchQuery = $state("");

	let chordsDirty = $state(false);
	// Collapsed panels are hidden, not removed, so unsaved edits survive.
	let chordsOpen = $state(false);
	let matchingOpen = $state(false);
	let layoutDraft = $state.raw<MatchLayout | null>(null);
	// Which song + chords the draft was made for. Right after switching songs
	// the draft still holds the previous song's boxes until the effect below
	// resets it, so everything reads `activeDraft`, which is null until then.
	let layoutDraftKey = $state("");
	let notesDraft = $state("");
	let matchView = $state<"edit" | "automatic">("edit");

	const songKey = $derived(page.url.searchParams.get("song"));

	onMount(() => {
		const stored = localStorage.getItem(REVIEWER_STORAGE_KEY);
		if (REVIEWERS.includes(stored as Reviewer)) reviewer = stored as Reviewer;
		void fetchRawAllSongInputs()
			.then((rows) => (rawBySong = indexInputsBySong(rows)))
			.catch(
				(err) => (rawError = err instanceof Error ? err.message : String(err))
			);
		void fetch(API)
			.then((res) => res.json())
			.then((entries: ReviewSummaryEntry[]) => {
				summary = new Map(entries.map((entry) => [entry.songKey, entry]));
				summaryLoaded = true;
			});
	});

	const chooseReviewer = (name: Reviewer) => {
		reviewer = name;
		localStorage.setItem(REVIEWER_STORAGE_KEY, name);
	};

	// The current song's review file, re-read whenever the song changes.
	$effect(() => {
		const key = songKey;
		if (!key) return;
		let active = true;
		void fetch(`${API}?song=${encodeURIComponent(key)}`)
			.then((res) => res.json())
			.then((loaded: SongReview | null) => {
				if (!active) return;
				review = loaded;
				reviewLoadedFor = key;
				notesDraft = loaded?.notes ?? "";
			});
		return () => {
			active = false;
		};
	});

	const baseline = $derived(
		songKey && rawBySong?.has(songKey)
			? baselineSong(rawBySong.get(songKey)!)
			: null
	);
	const reviewReady = $derived(reviewLoadedFor === songKey);
	const currentReview = $derived(reviewReady ? review : null);

	// Saved state is passed through JSON strings so it only changes when its
	// content does: saving notes replaces `review`, and that mustn't reset the
	// chord or matching drafts.
	const reviewChordsBeforeJson = $derived(
		JSON.stringify(currentReview?.chords.before ?? null)
	);
	const reviewChordsAfterJson = $derived(
		JSON.stringify(currentReview?.chords.after ?? null)
	);
	const reviewLayoutJson = $derived(
		JSON.stringify(
			currentReview
				? [
						currentReview.matching.after ?? null,
						currentReview.matching.chordsFingerprint ?? null
					]
				: null
		)
	);

	// "Before": the chords as the data had them before any review edit.
	const chordsBefore = $derived.by<CorrectedSongContents | null>(
		() =>
			JSON.parse(reviewChordsBeforeJson) ??
			(baseline ? contentsFromSong(baseline.song) : null)
	);
	const chordsAfter = $derived<CorrectedSongContents | null>(
		JSON.parse(reviewChordsAfterJson)
	);
	const savedChords = $derived(chordsAfter ?? chordsBefore);

	// The song as the data pipeline now has it — what matching runs on.
	const dataSong = $derived.by(() => {
		if (!baseline) return null;
		return chordsAfter
			? songFromContents(baseline.meta, chordsAfter)
			: baseline.song;
	});
	const fingerprint = $derived(dataSong ? songChordsFingerprint(dataSong) : "");

	const autoResult = $derived(
		dataSong
			? matchSongV2(dataSong, coreProgressions, DEFAULT_WEIGHTS, null)
			: null
	);
	const autoLayout = $derived(
		autoResult && dataSong
			? layoutFromSpans(
					autoResult.sectionResults.flatMap((result) => result.spans),
					dataSong.sections
				)
			: null
	);
	const savedLayout = $derived.by(() => {
		const saved: [MatchLayout | null, string | null] | null =
			JSON.parse(reviewLayoutJson);
		if (!dataSong || !saved || !saved[0]) return null;
		return usableMatchLayout(
			{
				matching: { after: saved[0], chordsFingerprint: saved[1] ?? undefined }
			} as SongReview,
			dataSong
		);
	});
	const staleLayout = $derived(
		Boolean(currentReview?.matching.after) && !savedLayout
	);

	// Start the matching draft from the saved layout (or the automatic one)
	// whenever the song or its chords change.
	$effect(() => {
		layoutDraft = savedLayout ?? autoLayout;
		layoutDraftKey = draftKey;
		matchView = "edit";
	});

	const draftKey = $derived(`${songKey}|${fingerprint}`);
	const activeDraft = $derived(
		layoutDraftKey === draftKey ? layoutDraft : null
	);

	const previewResult = $derived(
		dataSong && activeDraft
			? matchSongV2(dataSong, coreProgressions, DEFAULT_WEIGHTS, activeDraft)
			: null
	);
	const matchingDirty = $derived(
		activeDraft !== null &&
			!matchLayoutsEqual(activeDraft, savedLayout ?? autoLayout ?? undefined)
	);
	const notesDirty = $derived(notesDraft !== (currentReview?.notes ?? ""));
	const anyDirty = $derived(chordsDirty || matchingDirty || notesDirty);

	// ---- queue -------------------------------------------------------------

	const knownKeys = $derived(
		new Set(coverage.songs.map((song) => song.songKey))
	);
	const fullyApproved = $derived(
		new Set(
			[...summary.values()]
				// Approved on both counts, or waiting on a rescrape: nothing left
				// to review for now.
				.filter(
					(entry) =>
						(entry.chordsApproved && entry.matchingApproved) ||
						entry.needsRescrape
				)
				.map((entry) => entry.songKey)
		)
	);
	const pools = $derived({
		popular: popularPool(coverage.songs),
		problematic: problematicPool(
			problematicSongs,
			coverage.allSongsCoverageResult?.songCoverages ?? null
		)
	});
	const knownIssue = $derived(
		problematicSongs.find((song) => song.id === songKey)
	);
	const poolReason = $derived(
		lastPool
			? pools[lastPool].find((song) => song.songKey === songKey)?.reason
			: undefined
	);

	const confirmLeave = (): boolean =>
		!anyDirty ||
		confirm("You have unsaved changes on this song. Leave without saving?");

	const openSong = (key: string) => {
		if (key === songKey || !confirmLeave()) return;
		void goto(`${page.url.pathname}?song=${encodeURIComponent(key)}`, {
			noScroll: true,
			keepFocus: true
		});
		window.scrollTo({ top: 0 });
	};

	const nextSong = (pool: ReviewPool, skipCurrent = false) => {
		if (!reviewer) return;
		if (skipCurrent && songKey) skipped = new Set([...skipped, songKey]);
		const next = nextFromPool(pools[pool], {
			reviewer,
			fullyApproved,
			skipped: songKey ? new Set([...skipped, songKey]) : skipped,
			known: knownKeys
		});
		lastPool = pool;
		if (next) openSong(next.songKey);
		else actionError = `Nothing left in your ${pool} pool.`;
	};

	// ---- saving ------------------------------------------------------------

	type ActionBody = ReviewAction extends infer A
		? A extends ReviewAction
			? Omit<A, "songKey" | "by" | "chordsBefore">
			: never
		: never;

	const send = async (body: ActionBody) => {
		if (!songKey || !reviewer || !chordsBefore) return;
		busy = true;
		actionError = "";
		try {
			const res = await fetch(API, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ ...body, songKey, by: reviewer, chordsBefore })
			});
			if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
			const { review: saved, summary: entry } = (await res.json()) as {
				review: SongReview;
				summary: ReviewSummaryEntry;
			};
			review = saved;
			reviewLoadedFor = saved.songKey;
			summary = new Map(summary).set(entry.songKey, entry);
		} catch (err) {
			actionError = err instanceof Error ? err.message : String(err);
		} finally {
			busy = false;
		}
	};

	const saveChords = (contents: CorrectedSongContents) => {
		if (!baseline || !chordsBefore) return;
		const resulting = chordContentsEqual(contents, chordsBefore)
			? baseline.song
			: songFromContents(baseline.meta, contents);
		if (!resulting) {
			actionError = "Those chords couldn't be turned into a song.";
			return;
		}
		void send({
			action: "saveChords",
			after: contents,
			chordsFingerprint: songChordsFingerprint(resulting)
		});
	};

	const matchingContext = () => ({
		layout: activeDraft!,
		autoLayout: autoLayout!,
		chordsFingerprint: fingerprint
	});

	const saveMatching = () =>
		void send({ action: "saveMatching", ...matchingContext() });
	const approveChords = () =>
		void send({ action: "approve", target: "chords" });
	const approveMatching = () =>
		void send({ action: "approve", target: "matching", ...matchingContext() });
	const unapprove = (target: ReviewTarget) =>
		void send({ action: "unapprove", target });
	const flagRescrape = (on: boolean) =>
		void send({ action: "flagRescrape", on });
	const saveNotes = () => {
		if (notesDirty) void send({ action: "saveNotes", notes: notesDraft });
	};

	// ---- progress ----------------------------------------------------------

	const totalSongs = $derived(knownKeys.size || rawBySong?.size || 0);
	// A song counts as approved once both its chords and its matching are,
	// credited to whoever gave the later of the two approvals.
	const progress = $derived.by(() => {
		const entries = [...summary.values()];
		const approved = entries.filter(
			(e) => e.chordsApproved && e.matchingApproved
		);
		const finisher = (e: ReviewSummaryEntry) =>
			e.chordsApproved!.at > e.matchingApproved!.at
				? e.chordsApproved!.by
				: e.matchingApproved!.by;
		return {
			approved: approved.length,
			edited: approved.filter((e) => e.chordsEdited || e.matchingEdited).length,
			rescrape: entries.filter((e) => e.needsRescrape).length,
			byReviewer: REVIEWERS.map((name) => ({
				name,
				approved: approved.filter((e) => finisher(e) === name).length
			}))
		};
	});

	const percent = (n: number) => (totalSongs ? (n / totalSongs) * 100 : 0);
	const formatDate = (iso: string) =>
		new Date(iso).toLocaleDateString(undefined, {
			month: "short",
			day: "numeric",
			year: "numeric"
		});

	const selectedSong = $derived(
		songKey ? findGroupedSongByKey(coverage.songs, songKey) : null
	);
</script>

<svelte:head>
	<title>Review · Harmony</title>
	<link
		rel="stylesheet"
		href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap"
	/>
</svelte:head>

<svelte:window
	onbeforeunload={(e) => {
		if (anyDirty) e.preventDefault();
	}}
/>

{#snippet bar(label: string, value: number, detail: string)}
	<div class="bar-row">
		<span class="bar-label">{label}</span>
		<div class="bar-track">
			<div class="bar-fill" style="width: {percent(value)}%"></div>
		</div>
		<span class="bar-count"
			>{value.toLocaleString()} / {totalSongs.toLocaleString()}</span
		>
		<span class="bar-detail">{detail}</span>
	</div>
{/snippet}

<!-- A checkbox-style toggle: unchecked until approved, then checked with
	who approved it and when. Clicking again takes the approval back. -->
{#snippet approval(
	what: string,
	approved: SongReview["chords"]["approved"] | undefined,
	disabledReason: string,
	onapprove: () => void,
	onunapprove: () => void
)}
	<button
		type="button"
		role="checkbox"
		aria-checked={Boolean(approved)}
		class="approval"
		class:checked={approved}
		disabled={busy || !reviewer || (!approved && disabledReason !== "")}
		title={!approved && disabledReason ? disabledReason : ""}
		onclick={() => (approved ? onunapprove() : onapprove())}
	>
		<span class="tick" aria-hidden="true">{approved ? "✓" : ""}</span>
		{#if approved}
			{what} approved
			<span class="by">{approved.by} · {formatDate(approved.at)}</span>
		{:else}
			Approve {what.toLowerCase()}
		{/if}
	</button>
{/snippet}

<div class="review-page" style="--top-nav-height: {TOP_NAV_HEIGHT};">
	<TopNavBar showSearch={false} />

	<div class="content">
		<header class="page-header">
			<div class="title-row">
				<h1>Review</h1>
				<a href="/demo/review/changes/" class="changes-link">All changes →</a>
			</div>
			<p class="subtitle">
				Check each song's chords and matching, fix them, and check off each. A
				song counts as approved once both are. Saves go to
				<code>src/data/reviews/&lt;song&gt;.json</code>. Commit those files
				only; the map and charts get rebuilt in batches (<code
					>npm run rebuild</code
				>).
			</p>
		</header>

		<section class="progress" aria-label="Progress">
			{#if summaryLoaded && totalSongs > 0}
				{@render bar(
					"approved",
					progress.approved,
					`${progress.edited} with fixes`
				)}
				<p class="by-reviewer">
					{#each progress.byReviewer as r (r.name)}
						<span>{r.name}: {r.approved.toLocaleString()} approved</span>
					{/each}
					{#if progress.rescrape > 0}
						<span>{progress.rescrape.toLocaleString()} need a rescrape</span>
					{/if}
				</p>
			{:else}
				<p class="muted">Loading progress…</p>
			{/if}
		</section>

		{#if !reviewer}
			<div class="reviewer-picker">
				<span>Who's reviewing?</span>
				{#each REVIEWERS as name (name)}
					<button type="button" onclick={() => chooseReviewer(name)}
						>{name}</button
					>
				{/each}
			</div>
		{:else}
			<div class="picker">
				<span class="as"
					>Reviewing as <strong>{reviewer}</strong>
					<button type="button" class="link" onclick={() => (reviewer = null)}
						>switch</button
					></span
				>
				<button
					type="button"
					class="primary"
					disabled={coverage.songs.length === 0}
					onclick={() => nextSong("popular")}
				>
					Next popular
					<span class="count"
						>{remainingInPool(
							pools.popular,
							reviewer,
							fullyApproved,
							knownKeys
						).toLocaleString()}</span
					>
				</button>
				<button
					type="button"
					class="primary"
					disabled={coverage.songs.length === 0}
					onclick={() => nextSong("problematic")}
				>
					Next problematic
					<span class="count"
						>{coverage.allSongsCoverageResult
							? remainingInPool(
									pools.problematic,
									reviewer,
									fullyApproved,
									knownKeys
								).toLocaleString()
							: "…"}</span
					>
				</button>
				{#if songKey && lastPool}
					<button type="button" onclick={() => nextSong(lastPool!, true)}
						>Skip</button
					>
				{/if}
				<div class="search">
					<SongSelectDropdown
						songs={coverage.baseList}
						{selectedSong}
						selectedKey={songKey ?? ""}
						bind:searchQuery
						onSelectedKeyChange={openSong}
					/>
				</div>
			</div>
			{#if !coverage.allSongsCoverageResult && coverage.songs.length > 0}
				<p class="muted small">
					Working out which songs look problematic… until then, "problematic"
					only draws from the known-issues list.
				</p>
			{/if}
		{/if}

		{#if actionError}
			<p class="error">{actionError}</p>
		{/if}
		{#if rawError || coverage.loadError}
			<p class="error">{rawError || coverage.loadError}</p>
		{/if}

		{#if songKey}
			{#if !rawBySong || !reviewReady}
				<p class="muted">Loading song…</p>
			{:else if !baseline || !dataSong || !chordsBefore || !savedChords}
				<p class="error">No song "{songKey}" in songs.json.</p>
			{:else}
				<article class="song">
					<header class="song-header">
						<div>
							<h2>{baseline.meta.baseTitle}</h2>
							<p class="muted">
								{baseline.meta.artists.join(", ")}{baseline.meta.year
									? ` · ${Math.floor(baseline.meta.year)}`
									: ""} · <code>{songKey}</code>
								{#if reviewer && assignedReviewer(songKey) !== reviewer}
									· in {assignedReviewer(songKey)}'s half
								{/if}
							</p>
						</div>
					</header>
					{#if knownIssue}
						<p class="issue">
							Known issue: {knownIssue.chordProgressionIssues}
						</p>
					{:else if poolReason}
						<p class="muted small">Why this song: {poolReason}</p>
					{/if}

					<SongSheet
						song={dataSong}
						layout={chordsDirty ? null : activeDraft}
						layoutNote={chordsDirty
							? "matching hidden until chord edits are saved"
							: matchingDirty
								? "matching includes unsaved edits"
								: savedLayout
									? "saved matching"
									: "automatic matching"}
					/>

					<section class="panel">
						<div class="panel-header">
							<button
								type="button"
								class="collapse"
								aria-expanded={chordsOpen}
								onclick={() => (chordsOpen = !chordsOpen)}
								><span class="chevron" class:open={chordsOpen}>▸</span>
								<h3>1 · Chords</h3></button
							>
							{#if !chordContentsEqual(savedChords, chordsBefore)}
								<span class="pill edited">edited</span>
							{/if}
							{#if currentReview?.chords.needsRescrape}
								<span class="pill stale">needs rescrape</span>
							{/if}
							<span class="spacer"></span>
							{@render approval(
								"Chords",
								currentReview?.chords.approved,
								chordsDirty ? "Save or discard your chord edits first" : "",
								approveChords,
								() => unapprove("chords")
							)}
						</div>
						<div class="panel-body" hidden={!chordsOpen}>
							<ChordEditor
								before={chordsBefore}
								saved={savedChords}
								{busy}
								bind:dirty={chordsDirty}
								onsave={saveChords}
							/>
							<label class="rescrape">
								<input
									type="checkbox"
									checked={Boolean(currentReview?.chords.needsRescrape)}
									disabled={busy || !reviewer}
									onchange={(e) => flagRescrape(e.currentTarget.checked)}
								/>
								<span>
									<strong>Needs a rescrape</strong> — the chords are too missing
									or wrong to fix here.
									{#if currentReview?.chords.needsRescrape}
										<span class="muted"
											>Flagged by {currentReview.chords.needsRescrape.by}, {formatDate(
												currentReview.chords.needsRescrape.at
											)}. Kept out of the queues until it's rescraped.</span
										>
									{/if}
								</span>
							</label>
						</div>
					</section>

					<section class="panel">
						<div class="panel-header">
							<button
								type="button"
								class="collapse"
								aria-expanded={matchingOpen}
								onclick={() => (matchingOpen = !matchingOpen)}
								><span class="chevron" class:open={matchingOpen}>▸</span>
								<h3>2 · Matching</h3></button
							>
							{#if savedLayout && autoLayout && !matchLayoutsEqual(savedLayout, autoLayout)}
								<span class="pill edited">edited</span>
							{/if}
							{#if staleLayout}
								<span
									class="pill stale"
									title="The chords changed after this matching was saved"
									>saved matching is out of date</span
								>
							{/if}
							<span class="spacer"></span>
							{@render approval(
								"Matching",
								matchingDirty ? undefined : currentReview?.matching.approved,
								chordsDirty
									? "Save your chord edits first"
									: !activeDraft
										? "Matching is still loading"
										: "",
								approveMatching,
								() => unapprove("matching")
							)}
						</div>
						<div class="panel-body" hidden={!matchingOpen}>
							{#if chordsDirty}
								<p class="notice">
									Save your chord edits first — matching is checked against the
									saved chords.
								</p>
							{:else if activeDraft && autoLayout && previewResult && autoResult}
								<div class="segmented">
									<button
										type="button"
										class:active={matchView === "edit"}
										onclick={() => (matchView = "edit")}
										>{matchingDirty || savedLayout
											? "Your layout"
											: "Layout"}</button
									>
									<button
										type="button"
										class:active={matchView === "automatic"}
										onclick={() => (matchView = "automatic")}
										>Automatic (before)</button
									>
								</div>

								{#if matchView === "edit"}
									<MatchEditor
										song={dataSong}
										bind:layout={
											() => activeDraft!, (layout) => (layoutDraft = layout)
										}
										{coreProgressions}
										{autoLayout}
									/>
								{:else}
									<MatchEditor
										song={dataSong}
										layout={autoLayout}
										{coreProgressions}
										readonly
									/>
								{/if}

								<div class="match-summary">
									{#each [{ label: "Automatic", result: autoResult }, { label: matchingDirty ? "Your layout (unsaved)" : "Your layout", result: previewResult }] as column (column.label)}
										<div class="match-column">
											<h4>
												{column.label} · {column.result.explainedPercent}% of
												chords matched
											</h4>
											<ul>
												{#each column.result.matches as match (match.name + match.scale)}
													<li class:core={match.isCoreProgression}>
														<span class="match-name">{match.name}</span>
														<span class="muted"
															>×{match.matchCount} · {Math.round(
																match.coveragePercent
															)}%</span
														>
													</li>
												{:else}
													<li class="muted">No matches</li>
												{/each}
											</ul>
										</div>
									{/each}
								</div>

								<div class="actions">
									<button
										type="button"
										class="primary"
										disabled={busy || !matchingDirty}
										onclick={saveMatching}>Save matching</button
									>
									{#if matchingDirty}
										<button
											type="button"
											disabled={busy}
											onclick={() => (layoutDraft = savedLayout ?? autoLayout)}
											>Discard unsaved changes</button
										>
										<span class="unsaved">Unsaved changes</span>
									{/if}
									{#if !matchLayoutsEqual(activeDraft, autoLayout)}
										<button
											type="button"
											disabled={busy}
											onclick={() => (layoutDraft = autoLayout)}
											>Reset whole song to automatic</button
										>
									{/if}
								</div>
							{/if}
						</div>
					</section>

					<section class="panel">
						<div class="panel-header">
							<h3>Notes</h3>
							{#if notesDirty}<span class="unsaved">Unsaved</span>{/if}
						</div>
						<textarea
							class="notes"
							rows="4"
							placeholder="What was wrong, what you changed, anything odd about this song…"
							bind:value={notesDraft}
							onblur={saveNotes}
						></textarea>
						<div class="actions">
							<button
								type="button"
								disabled={busy || !notesDirty}
								onclick={saveNotes}>Save notes</button
							>
						</div>
					</section>

					{#if currentReview && currentReview.history.length > 0}
						<details class="history">
							<summary>History ({currentReview.history.length})</summary>
							<ul>
								{#each [...currentReview.history].reverse() as entry, i (i)}
									<li>
										<span class="muted"
											>{new Date(entry.at).toLocaleString()} · {entry.by}</span
										>
										{entry.action}
									</li>
								{/each}
							</ul>
						</details>
					{/if}
				</article>
			{/if}
		{:else if reviewer}
			<p class="muted">
				Pick "Next popular" or "Next problematic", or search for a song.
			</p>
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
	h4 {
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

	h4 {
		font-size: 0.75rem;
		font-weight: 500;
		color: #a1a1aa;
	}

	code {
		color: #d4d4d8;
	}

	.title-row {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
	}

	.changes-link {
		font-size: 0.75rem;
		color: #a5b4fc;
	}

	.subtitle,
	.muted {
		margin: 0;
		font-size: 0.75rem;
		color: #a1a1aa;
	}

	.small {
		font-size: 0.7rem;
	}

	.error {
		margin: 0;
		font-size: 0.75rem;
		color: #fca5a5;
	}

	.progress {
		display: flex;
		flex-direction: column;
		gap: 0.375rem;
		padding: 0.75rem;
		border: 1px solid #27272a;
		border-radius: 0.5rem;
	}

	.bar-row {
		display: grid;
		grid-template-columns: 5rem 1fr 8rem 6rem;
		align-items: center;
		gap: 0.625rem;
		font-size: 0.7rem;
	}

	.bar-label {
		color: #a1a1aa;
	}

	.bar-track {
		height: 0.5rem;
		border-radius: 9999px;
		background: #27272a;
		overflow: hidden;
	}

	.bar-fill {
		height: 100%;
		background: linear-gradient(90deg, #6366f1, #818cf8);
		border-radius: 9999px;
	}

	.bar-count {
		text-align: right;
		color: #e4e4e7;
	}

	.bar-detail {
		color: #71717a;
	}

	.by-reviewer {
		display: flex;
		gap: 1.5rem;
		margin: 0.25rem 0 0;
		font-size: 0.7rem;
		color: #a1a1aa;
	}

	.reviewer-picker,
	.picker {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.8rem;
	}

	.as {
		margin-right: 0.5rem;
		font-size: 0.75rem;
		color: #d4d4d8;
	}

	.count {
		margin-left: 0.25rem;
		opacity: 0.7;
		font-size: 0.65rem;
	}

	.search {
		flex: 1;
		min-width: 16rem;
	}

	:global(.review-page button.link) {
		background: none;
		border: none;
		padding: 0 0.25rem;
		color: #a5b4fc;
		font-size: 0.7rem;
		text-decoration: underline;
	}

	.song {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.issue {
		margin: 0;
		padding: 0.5rem 0.75rem;
		border-left: 3px solid #f59e0b;
		background: #1c1408;
		font-size: 0.75rem;
		color: #fde68a;
	}

	.panel {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		padding: 0.875rem;
		border: 1px solid #27272a;
		border-radius: 0.5rem;
		background: #0c0c0f;
	}

	:global(.review-page button.approval) {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		padding: 0.3rem 0.65rem 0.3rem 0.45rem;
		background: #18181b;
		border: 1px solid #52525b;
		color: #d4d4d8;
	}

	:global(.review-page button.approval.checked) {
		background: #14532d;
		border-color: #22c55e;
		color: #dcfce7;
	}

	.tick {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 0.95rem;
		height: 0.95rem;
		border: 1.5px solid #71717a;
		border-radius: 0.2rem;
		font-size: 0.7rem;
		line-height: 1;
	}

	.approval.checked .tick {
		background: #22c55e;
		border-color: #22c55e;
		color: #052e16;
		font-weight: 700;
	}

	.by {
		font-size: 0.65rem;
		opacity: 0.75;
	}

	.rescrape {
		display: flex;
		align-items: flex-start;
		gap: 0.5rem;
		padding: 0.5rem 0.625rem;
		border: 1px dashed #7f1d1d;
		border-radius: 0.375rem;
		font-size: 0.75rem;
		color: #e4e4e7;
	}

	.rescrape input {
		margin-top: 0.15rem;
	}

	.rescrape .muted {
		display: block;
		margin-top: 0.2rem;
	}

	.panel-body {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.panel-body[hidden] {
		display: none;
	}

	:global(.review-page button.collapse) {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		background: none;
		border: none;
		padding: 0;
		color: inherit;
	}

	.chevron {
		display: inline-block;
		font-size: 0.75rem;
		color: #a1a1aa;
		transition: transform 0.15s ease;
	}

	.chevron.open {
		transform: rotate(90deg);
	}

	.panel-header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
	}

	.spacer {
		flex: 1;
	}

	.notice {
		margin: 0;
		font-size: 0.75rem;
		color: #fbbf24;
	}

	.match-summary {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1rem;
	}

	.match-column ul {
		list-style: none;
		margin: 0.375rem 0 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
		font-size: 0.7rem;
	}

	.match-column li {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		color: #a1a1aa;
	}

	.match-column li.core .match-name {
		color: #86efac;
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

	.notes {
		width: 100%;
		box-sizing: border-box;
		resize: vertical;
	}

	.history {
		font-size: 0.7rem;
		color: #a1a1aa;
	}

	.history ul {
		margin: 0.375rem 0 0;
		padding-left: 1rem;
	}
</style>
