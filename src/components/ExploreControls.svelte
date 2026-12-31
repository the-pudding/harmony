<script>
	import { getContext, onMount } from "svelte";
	import { loadHexMapSnapshot } from "$data/hexMapSnapshot.js";
	import { featuredSyncedSongs as reference } from "$data/syncedSongs";
	import {
		detectQuery,
		matchProgression,
		progressionSpelling
	} from "$data/progressionQuery.js";
	import { highlightSegments } from "$data/searchHighlight.js";
	import {
		chordNotation,
		shownChord,
		shownName
	} from "$runes/chordNotation.svelte";

	const FEATURED_EMOJI = "🔊";

	const explore = getContext("explore");
	const { pickSong, pickCluster, pickArtist, clearArtist } = explore;
	const featuredSongKeys = new Set(reference.map((d) => d.songKey));

	const fold = (text) =>
		text
			.normalize("NFD")
			.replace(/\p{Diacritic}/gu, "")
			.toLowerCase()
			.replace(/['’]/g, "")
			.replace(/[^\p{L}\p{N}]+/gu, " ")
			.trim();

	// "and" reads the same as "&" (which folds away): "Kool and the Gang"
	// finds "Kool & The Gang". Text that is nothing but "and" keeps it.
	const normalize = (text) => {
		const folded = fold(text);
		return (
			folded
				.replace(/\band\b/g, " ")
				.replace(/ +/g, " ")
				.trim() || folded
		);
	};

	let songs = $state.raw([]);
	let clusters = $state.raw([]);
	let artists = $state.raw([]);
	let artistByName = new Map();
	let query = $state("");
	let open = $state(false);
	let activeIndex = $state(0);
	const listId = "explore-search-results";

	onMount(() => {
		loadHexMapSnapshot().then(
			({
				songKeys,
				titles,
				artists: songArtists,
				popularity,
				clusters: mapClusters
			}) => {
				const clusterNameByIndex = new Map();
				for (const cluster of mapClusters) {
					for (const i of cluster.songIndexes) {
						clusterNameByIndex.set(i, cluster.name);
					}
				}
				songs = songKeys.map((songKey, i) => {
					// " · " between artists: names hold commas ("Tyler, The Creator").
					const artist = songArtists[i].join(" · ");
					return {
						songKey,
						title: titles[i],
						artist,
						artistNames: songArtists[i],
						popularity: popularity[i],
						clusterName: clusterNameByIndex.get(i) ?? null,
						featured: featuredSongKeys.has(songKey),
						searchTitle: normalize(titles[i]),
						searchArtist: normalize(artist),
						searchBoth: normalize(`${titles[i]} ${artist}`)
					};
				});
				// Each credited artist once, with all their songs.
				artistByName = new Map();
				songArtists.forEach((names, i) => {
					for (const name of names) {
						let artist = artistByName.get(name);
						if (!artist) {
							artist = {
								name,
								songKeys: [],
								popularity: 0,
								searchName: normalize(name)
							};
							artistByName.set(name, artist);
						}
						artist.songKeys.push(songKeys[i]);
						artist.popularity += popularity[i];
					}
				});
				artists = [...artistByName.values()];
				// Far-away repeats share a name with a larger cluster (listed
				// first), and picking by name zooms to that one anyway.
				const seen = new Set();
				clusters = mapClusters.flatMap((cluster) => {
					if (!cluster.showLabel || seen.has(cluster.name)) return [];
					seen.add(cluster.name);
					return [
						{
							name: cluster.name,
							progressionNames: cluster.progressionNames,
							songCount: cluster.songIndexes.length
						}
					];
				});
			}
		);
	});

	const parsed = $derived(
		detectQuery(query, { acceptNumbers: chordNotation.nashville })
	);

	const plain = (text) => [{ text, match: false }];

	// A matched spelling, "I–V–vi–IV", with the matched chords (and the
	// dashes between two of them) marked.
	const spellingSegments = ({ tokens, matched }) =>
		tokens.flatMap((token, i) => [
			...(i > 0 ? [{ text: "–", match: matched[i - 1] && matched[i] }] : []),
			{ text: shownChord(token), match: matched[i] }
		]);

	const songResults = (q) => {
		const words = q.split(" ");
		return (
			songs
				.flatMap((song) => {
					if (!words.every((word) => song.searchBoth.includes(word))) return [];
					const startsWith = [
						song.searchTitle,
						song.searchArtist,
						song.searchBoth
					].some((text) => text.startsWith(q));
					return [{ song, rank: startsWith ? 0 : 1 }];
				})
				// Featured songs (the ones with clips) first within a rank: a big
				// artist's chart hits would otherwise crowd them out of the list.
				.sort(
					(a, b) =>
						a.rank - b.rank ||
						b.song.featured - a.song.featured ||
						b.song.popularity - a.song.popularity
				)
				.map(({ song }) => ({
					type: "song",
					key: song.songKey,
					song,
					title: highlightSegments(song.title, words),
					detail: highlightSegments(song.artist, words)
				}))
		);
	};

	// Clusters whose progressions start with the query come first, then
	// ones that contain it; bigger clusters first within each.
	const clusterResults = (codes) =>
		clusters
			.flatMap((cluster) => {
				let best = null;
				for (const progressionName of cluster.progressionNames) {
					const match = matchProgression(codes, progressionName);
					if (match && (best === null || match.rank < best.rank)) best = match;
				}
				return best ? [{ cluster, rank: best.rank, match: best }] : [];
			})
			.sort(
				(a, b) => a.rank - b.rank || b.cluster.songCount - a.cluster.songCount
			)
			.map(({ cluster, match }) => ({
				type: "cluster",
				key: cluster.name,
				cluster,
				title: plain(shownName(cluster.name)),
				detail: [
					...spellingSegments(match),
					...plain(` · ${cluster.songCount} songs`)
				]
			}));

	// Clusters named with every word of the query (e.g. "jazz doo wop"),
	// name prefix matches first, then bigger clusters.
	const clusterNameResults = (q) => {
		const words = q.split(" ");
		return clusters
			.flatMap((cluster) => {
				const name = normalize(shownName(cluster.name));
				if (!words.every((word) => name.includes(word))) return [];
				return [{ cluster, rank: name.startsWith(q) ? 0 : 1 }];
			})
			.sort(
				(a, b) => a.rank - b.rank || b.cluster.songCount - a.cluster.songCount
			)
			.map(({ cluster }) => ({
				type: "cluster",
				key: cluster.name,
				cluster,
				title: highlightSegments(shownName(cluster.name), words),
				detail: plain(
					`${cluster.progressionNames.map((name) => shownName(progressionSpelling(name))).join(" · ")} · ${cluster.songCount} songs`
				)
			}));
	};

	// The artists credited with every word of the query, name prefix
	// matches first, then the most popular; only the top few, so a short
	// query still leaves room for songs.
	const MAX_ARTIST_RESULTS = 4;
	const artistResults = (q) => {
		const words = q.split(" ");
		const named = artists.flatMap((artist) => {
			if (!words.every((word) => artist.searchName.includes(word))) return [];
			return [{ artist, rank: artist.searchName.startsWith(q) ? 0 : 1 }];
		});
		// A whole credit ("Kool & The Gang", "Dua Lipa DaBaby") names no one
		// artist: offer the artists of the songs billed that way.
		const billed = named.length
			? []
			: [
					...new Set(
						songs
							.filter((song) =>
								words.every((word) => song.searchArtist.includes(word))
							)
							.flatMap((song) => song.artistNames)
					)
				].map((name) => ({ artist: artistByName.get(name), rank: 2 }));
		return [...named, ...billed]
			.sort(
				(a, b) => a.rank - b.rank || b.artist.popularity - a.artist.popularity
			)
			.slice(0, MAX_ARTIST_RESULTS)
			.map(({ artist }) => ({
				type: "artist",
				key: `artist:${artist.name}`,
				artist,
				title: highlightSegments(artist.name, words),
				detail: plain(
					`Artist · ${artist.songKeys.length} song${artist.songKeys.length === 1 ? "" : "s"}`
				)
			}));
	};

	const results = $derived.by(() => {
		if (parsed.kind !== "text") return clusterResults(parsed.codes);
		const q = normalize(query);
		if (!q) return [];
		return [...clusterNameResults(q), ...artistResults(q), ...songResults(q)];
	});

	// The map holds its frame while the list is open (see Index).
	const listShown = $derived(open && results.length > 0);
	$effect(() => {
		explore.setResultsOpen?.(listShown);
	});
	$effect(() => () => explore.setResultsOpen?.(false));

	$effect(() => {
		results;
		activeIndex = 0;
	});

	// The song last picked here, while its text is still in the box: once
	// the map lets go of it (a click elsewhere, a pan, another dot), the
	// box clears.
	let pickedSongKey = $state(null);
	// Whether the box holds a pick (song or cluster) rather than half-typed
	// text; half-typed text clears as soon as focus leaves the box.
	let committed = $state(false);
	$effect(() => {
		if (pickedSongKey === null) return;
		if (explore.searchedSongKey === pickedSongKey) return;
		pickedSongKey = null;
		query = "";
	});

	// Likewise the artist last picked here: once the map drops their songs
	// (a click on empty map, another pick), the box clears. An artist picked
	// elsewhere (the chords drawer's "view") shows in the box the same way.
	let pickedArtistName = $state(null);
	$effect(() => {
		const name = explore.artistName ?? null;
		if (name === pickedArtistName) return;
		if (name === null) {
			pickedArtistName = null;
			query = "";
			return;
		}
		pickedSongKey = null;
		pickedArtistName = name;
		query = name;
		committed = true;
	});

	const choose = (result) => {
		open = false;
		committed = true;
		pickedArtistName = null;
		if (result.type === "cluster") {
			pickedSongKey = null;
			clearArtist();
			query = shownName(result.cluster.name);
			pickCluster(result.cluster.name);
		} else if (
			result.type === "artist" &&
			result.artist.songKeys.length === 1
		) {
			// An artist with one song: just that song, as if it were picked.
			const song = songs.find((d) => d.songKey === result.artist.songKeys[0]);
			clearArtist();
			query = `${song.title} — ${song.artist}`;
			pickSong(song.songKey, song.clusterName);
			pickedSongKey = song.songKey;
		} else if (result.type === "artist") {
			pickedSongKey = null;
			query = result.artist.name;
			pickArtist(result.artist.name, result.artist.songKeys);
			pickedArtistName = result.artist.name;
		} else {
			query = `${result.song.title} — ${result.song.artist}`;
			pickSong(result.song.songKey, result.song.clusterName);
			pickedSongKey = result.song.songKey;
		}
	};

	const onKeyDown = (event) => {
		if (event.key === "Escape") {
			open = false;
			return;
		}
		if (!results.length) return;
		if (event.key === "ArrowDown" || event.key === "ArrowUp") {
			event.preventDefault();
			open = true;
			const step = event.key === "ArrowDown" ? 1 : -1;
			activeIndex = (activeIndex + step + results.length) % results.length;
			document
				.getElementById(`${listId}-${activeIndex}`)
				?.scrollIntoView({ block: "nearest" });
		} else if (event.key === "Enter" && open) {
			event.preventDefault();
			choose(results[activeIndex]);
		}
	};
</script>

{#snippet highlighted(
	segments
)}{#each segments as segment, i (i)}{#if segment.match}<mark
				>{segment.text}</mark
			>{:else}{segment.text}{/if}{/each}{/snippet}

<div class="controls">
	<div class="search">
		<input
			type="search"
			placeholder="Search artists and songs. Or, progressions: '{shownName(
				'ii V I'
			)}' or 'Dm G C'"
			autocomplete="off"
			spellcheck="false"
			role="combobox"
			aria-expanded={open && results.length > 0}
			aria-controls={listId}
			aria-activedescendant={open && results.length
				? `${listId}-${activeIndex}`
				: undefined}
			bind:value={query}
			oninput={() => {
				open = true;
				pickedSongKey = null;
				committed = false;
				// Typing replaces a picked artist; their songs let go.
				if (pickedArtistName !== null) {
					pickedArtistName = null;
					clearArtist();
				}
			}}
			onfocus={() => (open = true)}
			onblur={() => {
				open = false;
				if (!committed) query = "";
			}}
			onkeydown={onKeyDown}
		/>
		{#if open && query.trim()}
			<ul id={listId} role="listbox">
				{#if parsed.kind !== "text"}
					<li class="heading" role="presentation">
						Progression: {parsed.romanTokens
							.map(shownChord)
							.join(" → ")}{#if parsed.keyLabel}
							<span class="key"> in {parsed.keyLabel}</span>{/if}
					</li>
				{/if}
				{#each results as result, i (result.key)}
					<li id="{listId}-{i}" role="option" aria-selected={i === activeIndex}>
						<button
							tabindex="-1"
							class:active={i === activeIndex}
							onmousedown={(event) => event.preventDefault()}
							onclick={() => choose(result)}
							onmouseenter={() => (activeIndex = i)}
						>
							<span class="title"
								>{#if result.song?.featured}<span
										class="featured"
										title="Featured: plays a clip">{FEATURED_EMOJI}</span
									>{" "}{/if}{@render highlighted(result.title)}</span
							>
							<span class="artist">{@render highlighted(result.detail)}</span>
						</button>
					</li>
				{:else}
					<li class="empty">
						{#if !songs.length}
							Loading songs…
						{:else if parsed.kind !== "text"}
							No clusters built on that progression
						{:else}
							No matches
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</div>
</div>

<style>
	/* The text box's width, whatever the results hold: their long
	   one-line titles would otherwise widen it. */
	.controls {
		width: 100%;
		contain: inline-size;
	}

	.search {
		margin: 0;
	}

	input {
		width: 100%;
		padding: 0.5rem 0.75rem;
		font: inherit;
		font-size: var(--16px);
		color: var(--color-fg);
		background: rgb(0 0 0 / 0.5);
		border: 1px solid rgb(255 255 255 / 0.25);
		border-radius: 4px;
		text-overflow: ellipsis;
	}

	input:focus {
		outline: none;
		border-color: rgb(255 255 255 / 0.6);
	}

	input::-webkit-search-cancel-button {
		cursor: pointer;
	}

	ul {
		list-style: none;
		margin: 0.25rem 0 0;
		padding: 0.25rem 0;
		max-height: 16rem;
		overflow-y: auto;
		pointer-events: auto;
		background: rgb(0 0 0 / 0.7);
		border: 1px solid rgb(255 255 255 / 0.15);
		border-radius: 4px;
		text-shadow: none;
	}

	li {
		margin: 0;
		padding: 0;
	}

	.search button {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
		width: 100%;
		padding: 0.375rem 0.75rem;
		border: none;
		border-radius: 0;
		background: none;
		color: var(--color-fg);
		font-family: inherit;
		font-size: var(--14px);
		text-align: left;
		cursor: pointer;
	}

	.search button.active,
	.search button:hover {
		background: rgb(255 255 255 / 0.12);
		color: var(--color-fg);
	}

	.title {
		flex: none;
		max-width: 60%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.artist {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: color-mix(in srgb, var(--color-fg) 60%, transparent);
	}

	mark {
		padding: 0 0.0625rem;
		border-radius: 2px;
		background: rgb(250 204 21 / 0.3);
		color: #fff;
		font-weight: 700;
	}

	.heading {
		padding: 0.25rem 0.75rem 0.375rem;
		font-size: var(--12px, 0.75rem);
		letter-spacing: 0.02em;
		opacity: 0.7;
	}

	.key {
		opacity: 0.8;
	}

	.empty {
		padding: 0.375rem 0.75rem;
		font-size: var(--14px);
		opacity: 0.6;
	}
</style>
