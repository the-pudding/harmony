<script lang="ts">
	import "../review.css";
	import { onMount } from "svelte";
	import coreProgressionsData from "$data/core-progressions.js";
	import TopNavBar from "../../../../chord-search-demo/top-nav-bar/TopNavBar.svelte";
	import { TOP_NAV_HEIGHT } from "../../../../chord-search-demo/constants.js";
	import {
		chordsEdited,
		matchingEdited,
		REVIEWERS,
		type MatchLayout,
		type SongReview
	} from "../../../../data/songReview.js";
	import ChordDiffView from "../components/ChordDiffView.svelte";
	import MatchEditor from "../components/MatchEditor.svelte";
	import { songFromContents } from "../reviewSong.js";

	// Every review with an edit or a note, newest first: for finding patterns
	// in what the data gets wrong.
	let reviews = $state.raw<SongReview[]>([]);
	let loaded = $state(false);
	let kind = $state<"all" | "chords" | "matching" | "notes" | "rescrape">(
		"all"
	);
	let reviewer = $state<string>("all");
	let query = $state("");

	onMount(() => {
		void fetch("/demo/review/api/?all")
			.then((res) => res.json())
			.then((all: SongReview[]) => {
				reviews = all;
				loaded = true;
			});
	});

	const lastChange = (review: SongReview): string =>
		review.history[review.history.length - 1]?.at ?? "";

	const reviewersOf = (review: SongReview): Set<string> =>
		new Set(review.history.map((entry) => entry.by));

	const titleFromKey = (songKey: string): string => {
		const [artist, ...song] = songKey.split("__");
		const words = (slug: string) =>
			slug
				.split("-")
				.map((w) => w.charAt(0).toUpperCase() + w.slice(1))
				.join(" ");
		return `${words(song.join(" "))} — ${words(artist)}`;
	};

	const visible = $derived(
		reviews
			.filter((review) => {
				const c = chordsEdited(review);
				const m = matchingEdited(review);
				const n = review.notes.trim().length > 0;
				const r = Boolean(review.chords.needsRescrape);
				if (kind === "all" && !(c || m || n || r)) return false;
				if (kind === "rescrape" && !r) return false;
				if (kind === "chords" && !c) return false;
				if (kind === "matching" && !m) return false;
				if (kind === "notes" && !n) return false;
				if (reviewer !== "all" && !reviewersOf(review).has(reviewer))
					return false;
				const q = query.trim().toLowerCase();
				return (
					!q ||
					review.songKey.includes(q) ||
					review.notes.toLowerCase().includes(q)
				);
			})
			.sort((a, b) => lastChange(b).localeCompare(lastChange(a)))
	);

	const changedSections = (before: MatchLayout, after: MatchLayout): number[] =>
		after.sections.flatMap((section, index) =>
			JSON.stringify(section.spans) ===
			JSON.stringify(before.sections[index]?.spans)
				? []
				: [index]
		);

	const songFor = (review: SongReview) =>
		songFromContents(
			{ songKey: review.songKey, baseTitle: review.songKey, artists: [] },
			review.chords.after ?? review.chords.before
		);

	const formatDate = (iso: string) =>
		new Date(iso).toLocaleDateString(undefined, {
			month: "short",
			day: "numeric",
			year: "numeric"
		});
</script>

<svelte:head>
	<title>Review changes · Harmony</title>
</svelte:head>

<div class="review-page" style="--top-nav-height: {TOP_NAV_HEIGHT};">
	<TopNavBar showSearch={false} />
	<div class="content">
		<header>
			<div class="title-row">
				<h1>Review changes</h1>
				<a href="/demo/review/">← Back to reviewing</a>
			</div>
			<p class="muted">
				Every song where a reviewer changed the chords or matching, left a note,
				or flagged it for a rescrape, with what it was before and what it is
				now.
			</p>
		</header>

		<div class="filters">
			<div class="segmented" role="group" aria-label="Show">
				{#each [["all", "All"], ["chords", "Chord edits"], ["matching", "Matching edits"], ["notes", "With notes"], ["rescrape", "Needs rescrape"]] as [value, label] (value)}
					<button
						type="button"
						class:active={kind === value}
						onclick={() => (kind = value as typeof kind)}>{label}</button
					>
				{/each}
			</div>
			<select bind:value={reviewer} aria-label="Reviewer">
				<option value="all">Both reviewers</option>
				{#each REVIEWERS as name (name)}
					<option value={name}>{name}</option>
				{/each}
			</select>
			<input
				bind:value={query}
				placeholder="Search songs and notes"
				aria-label="Search"
			/>
			<span class="muted">{visible.length} songs</span>
		</div>

		{#if !loaded}
			<p class="muted">Loading…</p>
		{:else if visible.length === 0}
			<p class="muted">Nothing here yet.</p>
		{/if}

		{#each visible as review (review.songKey)}
			{@const song = songFor(review)}
			{@const matching = review.matching}
			<article class="card">
				<header class="card-header">
					<a href="/demo/review/?song={review.songKey}" class="song-title"
						>{titleFromKey(review.songKey)}</a
					>
					{#if review.chords.approved && matching.approved}
						<span class="pill approved">✓ approved</span>
					{/if}
					{#if review.chords.needsRescrape}
						<span class="pill stale"
							>needs rescrape · {review.chords.needsRescrape.by}</span
						>
					{/if}
					{#if chordsEdited(review)}<span class="pill edited"
							>chords edited</span
						>{/if}
					{#if matchingEdited(review)}<span class="pill edited"
							>matching edited</span
						>{/if}
					<span class="muted when"
						>{lastChange(review) ? formatDate(lastChange(review)) : ""}</span
					>
				</header>

				{#if review.notes.trim()}
					<p class="notes">{review.notes}</p>
				{/if}

				{#if chordsEdited(review) && review.chords.after}
					<div class="block">
						<h3>Chords</h3>
						<ChordDiffView
							before={review.chords.before.sections}
							after={review.chords.after.sections}
							onlyChanges
						/>
					</div>
				{/if}

				{#if matchingEdited(review) && matching.before && matching.after && song}
					{@const sections = changedSections(matching.before, matching.after)}
					<div class="block">
						<h3>Matching</h3>
						<p class="label">Before (automatic)</p>
						<MatchEditor
							{song}
							layout={matching.before}
							coreProgressions={coreProgressionsData}
							readonly
							onlySections={sections}
						/>
						<p class="label">After</p>
						<MatchEditor
							{song}
							layout={matching.after}
							coreProgressions={coreProgressionsData}
							readonly
							onlySections={sections}
						/>
					</div>
				{/if}
			</article>
		{/each}
	</div>
</div>

<style>
	.content {
		max-width: 72rem;
		margin: 0 auto;
		padding: 1.5rem 12px 5rem;
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	h1,
	h3 {
		margin: 0;
	}

	h1 {
		font-size: 1.125rem;
	}

	h3 {
		font-size: 0.8rem;
		margin-bottom: 0.5rem;
	}

	a {
		color: #a5b4fc;
		font-size: 0.75rem;
	}

	.title-row {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
	}

	.muted {
		margin: 0;
		font-size: 0.75rem;
		color: #a1a1aa;
	}

	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		align-items: center;
	}

	.card {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		padding: 0.875rem;
		border: 1px solid #27272a;
		border-radius: 0.5rem;
		background: #0c0c0f;
	}

	.card-header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
	}

	.song-title {
		font-size: 0.9rem;
		font-weight: 600;
		color: #f4f4f5;
	}

	.when {
		margin-left: auto;
	}

	.notes {
		margin: 0;
		padding: 0.5rem 0.75rem;
		border-left: 3px solid #6366f1;
		background: #111127;
		font-size: 0.75rem;
		white-space: pre-wrap;
	}

	.label {
		margin: 0.5rem 0 0.25rem;
		font-size: 0.7rem;
		color: #a1a1aa;
	}
</style>
