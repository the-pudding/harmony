<script>
	import { MediaQuery } from "svelte/reactivity";
	import Chapters from "$components/Chapters.svelte";
	import Landing from "$components/Landing.svelte";
	import HexMap from "$components/HexMap.svelte";
	import Tap from "$components/helpers/Tap.svelte";
	import Slider from "$components/helpers/Slider.svelte";
	import Slide from "$components/helpers/Slider.Slide.svelte";
	import Video from "$components/Video.svelte";
	import NerdNote from "$components/NerdNote.svelte";
	import NotationText from "$components/NotationText.svelte";
	import Player from "$components/Player.svelte";
	import ClusterBeeswarm from "$components/ClusterBeeswarm.svelte";
	import ArtistProgressions from "$components/ArtistProgressions.svelte";
	import SongChordsDrawer from "$components/song-chords-drawer/SongChordsDrawer.svelte";
	import UltimateGuitar from "$components/UltimateGuitar.svelte";
	import RomanNumerals from "$components/RomanNumerals.svelte";
	import ChordShares from "$components/ChordShares.svelte";
	import EffectiveProgressions from "$components/EffectiveProgressions.svelte";
	import Signatures from "$components/Signatures.svelte";
	import ExploreControls from "$components/ExploreControls.svelte";
	import IntroHints from "$components/IntroHints.svelte";
	import List from "$components/List.svelte";
	import Footer from "$components/Footer.svelte";
	import MethodsModal from "$components/MethodsModal.svelte";
	import CMS from "$components/helpers/CMS.svelte";
	import { fade } from "svelte/transition";
	import copy from "$data/copy";
	import {
		parseMapScene,
		STAGE_SCENE,
		withoutStaging,
		withStageMap
	} from "$components/storymap/mapScene";
	import { chordify } from "$utils/chordify";
	import { onMount, setContext, tick, untrack } from "svelte";
	import { loadHexMapSnapshot } from "$data/hexMapSnapshot.js";
	import { storyMedia } from "$runes/storyMedia.svelte";
	import { videoCues, videoSongKeys, videoStaggers } from "$data/videoCues";
	import { createExplore } from "$runes/explore.svelte";
	import { sameClusterName } from "$data/clusterName";
	import { featuredSongsOf } from "$data/featuredClusters";
	import { spanStyle } from "$routes/demo/record/timelineStyles";
	import { audio, stopAllAudio } from "$runes/audio.svelte";
	import { songDots } from "$runes/songDots.svelte";
	import { createSlideText } from "$runes/slideText.svelte";
	import { holdTextFor } from "$runes/textGate.svelte";
	import { stageMap } from "$runes/stageMap.svelte";
	import { mapColors } from "$runes/mapColors.svelte";
	// DEV-ONLY-REMOVE-BEFORE-PUBLISH (1/4): see src/utils/slideParam.js. Delete this import.
	import { readSlideParam, writeSlideParam } from "$utils/slideParam";
	import mutedSvg from "$svg/muted.svg";
	import unmutedSvg from "$svg/unmuted.svg";

	const components = {
		Landing,
		Video,
		NerdNote,
		NotationText,
		List,
		ChordShares,
		Signatures,
		UltimateGuitar,
		RomanNumerals,
		EffectiveProgressions,
		ExploreControls
	};

	let slideCount = 0;
	const sections = copy.sections.map((section) => ({
		...section,
		slides: section.slides.map((s) => ({ ...s, i: slideCount++ }))
	}));
	const allSlides = sections
		.map((d, i) => d.slides.map((s) => ({ ...s, section: i })))
		.flat();

	// DEV-ONLY-REMOVE-BEFORE-PUBLISH (2/4): when removing, change the next line
	// to `$state(0)`.
	let slideI = $state(readSlideParam(allSlides.length));
	// The slide this one was reached from (null on the first one shown).
	let previousSlideI = $state(null);
	// DEV-ONLY-REMOVE-BEFORE-PUBLISH (3/4): delete the next line entirely.
	$effect(() => writeSlideParam(slideI));
	// DEV-ONLY-REMOVE-BEFORE-PUBLISH (4/4): the server renders slide 0 and
	// hydration keeps its {@html}, so ?slide=N re-renders the text once mounted.
	// Delete these lines and the `{#key textRemount}` wrapper below.
	let textRemount = $state(false);
	onMount(() => {
		if (slideI !== 0) {
			textRemount = true;
			slideText.arrive();
		}
	});
	let { text, textArrives, stage, overlay } = $derived(allSlides[slideI]);
	let stageEl = $state();
	let mapMoving = $state(false);
	const slideText = createSlideText({
		get arrives() {
			return textArrives;
		},
		get steppedForward() {
			return previousSlideI !== null && slideI === previousSlideI + 1;
		},
		get videoStopped() {
			return storyMedia.stoppedVideoId === stage?.videoId;
		},
		get moving() {
			return !songDots.arrived || (mapShown && mapMoving);
		},
		get stageEl() {
			return stageEl;
		},
		onMapReleased: () => (textFocusCluster = undefined)
	});
	// Text that waited fades in by CSS instead.
	const arriveText = (node) =>
		fade(
			node,
			slideText.showsAtOnce ? { delay: 200, duration: 250 } : { duration: 0 }
		);
	// The slide whose scene the map shows.
	let mapSlideI = $derived(slideText.mapHeld ? previousSlideI : slideI);
	let { map } = $derived(allSlides[mapSlideI]);
	let { component: stageComponentName, ...stageProps } = $derived(stage ?? {});
	let { component: overlayComponentName, ...overlayProps } = $derived(
		overlay ?? {}
	);
	// the methods, opened over the page from the explore slide
	let methodsOpen = $state(false);
	let onExploreSlide = $derived(
		text?.some((block) => block.type === "ExploreControls") ?? false
	);
	// Below the explore slide's map, the footer: the down tab scrolls to it,
	// and once there, the up tab returns to the story. Until the down tab is
	// clicked it takes no room, so the page can't be scrolled down to it; back
	// at the top, it closes again.
	let footerOpen = $state(false);
	let footerReached = false;
	let footerEl = $state();
	let footerHeight = $state(0);
	let scrollY = $state(0);
	let innerHeight = $state(0);
	let onFooter = $derived(
		onExploreSlide &&
			footerHeight > 0 &&
			scrollY >= Math.min(footerHeight, innerHeight) / 2
	);
	// Only the tabs move between the map and the footer: the page can't be
	// scrolled by hand while the footer's open (scrolling by code still can).
	$effect(() => {
		document.documentElement.classList.toggle("scroll-locked", footerOpen);
		return () => document.documentElement.classList.remove("scroll-locked");
	});
	$effect(() => {
		if (onFooter) footerReached = true;
		else if (footerReached && scrollY === 0) {
			footerReached = false;
			footerOpen = false;
		}
	});
	const scrollToFooter = async () => {
		footerOpen = true;
		await tick();
		footerEl?.scrollIntoView({ behavior: "smooth", block: "start" });
	};
	const scrollToStory = () => window.scrollTo({ top: 0, behavior: "smooth" });
	let StageComponent = $derived(
		stageComponentName ? (components[stageComponentName] ?? null) : null
	);
	let OverlayComponent = $derived(
		overlayComponentName ? (components[overlayComponentName] ?? null) : null
	);

	setContext("state", {
		get slideI() {
			return slideI;
		},
		set slideI(value) {
			goToSlide(value);
		}
	});

	let movedForward = $derived(
		previousSlideI === null || slideI > previousSlideI
	);
	let stageIsNew = $derived(
		previousSlideI === null ||
			allSlides[previousSlideI].stage?.component !== stageComponentName
	);
	// A new stage reached going forward waits, hidden, for its songs' dots
	// to reach it (stageWaits).
	let stageArrivesForward = $derived(movedForward && stageIsNew);

	// a <button><strong class=progression> in the text refocuses the map on
	// that cluster, and clicking it again lets go; the slide's own
	// focusCluster comes back then, and on the next visit
	let textFocusCluster = $state();
	// zoomAfterMove: the camera stays zoomed out while the songs move to their
	// places (from the map's first move to its rest), then zooms in. Hexes
	// stay out meanwhile, so the map stays dots from start to finish.
	let zoomHeld = $state(false);
	let zoomHeldMoved = false;
	let zoomHeldTimer;
	const releaseZoom = () => {
		clearTimeout(zoomHeldTimer);
		zoomHeld = false;
	};
	$effect(() => {
		if (!zoomHeld) return;
		if (mapMoving) zoomHeldMoved = true;
		else if (zoomHeldMoved) releaseZoom();
	});
	$effect(() => () => clearTimeout(zoomHeldTimer));
	let copyScene = $derived.by(() => {
		const scene = parseMapScene(
			zoomHeld && map?.zoomAfterMove === "true"
				? { ...map, focusCluster: undefined, focusSong: undefined }
				: map
		);
		if (scene === null) return null;
		// Going back, the map moves in one go.
		const staged = movedForward ? scene : withoutStaging(scene);
		return textFocusCluster === undefined
			? staged
			: { ...staged, camera: { kind: "cluster", name: textFocusCluster } };
	});
	// What the slide's stage asks of the map: the chart it features and its
	// own songs, which it plays when their dots are clicked.
	let mapScene = $derived(
		copyScene &&
			withStageMap(copyScene, {
				chart: stageMap.chart,
				songKeys: stageMap.songKeys
			})
	);
	let stagePlays = $derived(stageMap.onSongClick !== null);
	// While followVideo plays: the song playing is spotlit and earlier cues'
	// songs stay lit. Its stagger (see videoStaggers) then brings in the rest
	// of its songs one after another, each label flashing as it comes in.
	let followedCues = $derived(
		mapScene?.media.followVideo != null &&
			mapScene.media.followVideo === storyMedia.videoId
			? (videoCues[storyMedia.videoId] ?? null)
			: null
	);
	let playingCue = $derived(followedCues?.[storyMedia.cueIndex] ?? null);
	let mediaSpotlitSongKey = $derived(playingCue?.songKey ?? null);
	// The song playing, when it isn't in our data: a dotted ring in the sky,
	// labeled, that fades out when it ends.
	let ghostSongs = $derived(
		playingCue && playingCue.songKey === null
			? [
					{
						id: `${playingCue.artist}--${playingCue.song}`,
						title: playingCue.song,
						artist: playingCue.artist,
						year: playingCue.year,
						current: true
					}
				]
			: []
	);
	let followedStagger = $derived(
		followedCues ? (videoStaggers[storyMedia.videoId] ?? null) : null
	);
	let staggerStarted = $derived(
		followedStagger !== null && storyMedia.cueIndex >= followedStagger.afterCue
	);
	let staggerShown = $state(0);
	$effect(() => {
		const stagger = followedStagger;
		if (!stagger || !staggerStarted) {
			staggerShown = 0;
			return;
		}
		let timer;
		const step = () => {
			if (untrack(() => staggerShown) >= stagger.songKeys.length) return;
			staggerShown = untrack(() => staggerShown) + 1;
			timer = setTimeout(step, stagger.intervalMs);
		};
		timer = setTimeout(
			step,
			untrack(() => staggerShown) === 0 ? stagger.delayMs : stagger.intervalMs
		);
		return () => clearTimeout(timer);
	});
	let flashSongKeys = $derived(
		followedStagger?.songKeys.slice(0, staggerShown) ?? []
	);
	const songKeysOf = (cues) =>
		cues.flatMap(({ songKey }) => (songKey === null ? [] : [songKey]));
	// litVideoSongs: every song the video stands for, lit at once (the
	// video's slide brought them in already). Lighting them one by one would
	// restart any move the map is making each time, stalling it.
	let litVideo = $derived(mapScene?.media.litVideoSongs ?? null);
	let litSongKeys = $derived.by(() => {
		if (litVideo) {
			return videoSongKeys[litVideo] ?? [];
		}
		const played =
			followedCues?.slice(0, Math.max(0, storyMedia.cueIndex)) ?? [];
		return [...songKeysOf(played), ...flashSongKeys];
	});
	// A slide's stage waits for the map's staged reveal (revealSongs,
	// revealClusters), and one that arrives going forward also for its songs'
	// dots to reach it.
	let mapRevealRunning = $state(false);
	let mapRevealStaged = $derived(
		(mapScene?.reveal.songs.length ?? 0) +
			(mapScene?.reveal.clusters.length ?? 0) >
			0
	);
	let stageWaits = $derived(
		(mapRevealRunning && mapRevealStaged) ||
			(stageArrivesForward && !songDots.arrived)
	);
	let focusedCluster = $derived(
		mapScene?.camera.kind === "cluster" ? mapScene.camera.name : undefined
	);

	// The text's cluster buttons (from the copy's HTML) show which one the
	// map is on, in the selected style.
	let textInnerEl = $state();
	$effect(() => {
		const focused = focusedCluster;
		void text;
		if (!textInnerEl) return;
		for (const button of textInnerEl.querySelectorAll("button")) {
			const strong = button.querySelector(
				"strong.progression, strong.progressions"
			);
			if (!strong) continue;
			const selected =
				focused !== undefined &&
				sameClusterName(strong.textContent.trim(), focused);
			button.classList.toggle("selected", selected);
			button.setAttribute("aria-pressed", String(selected));
		}
	});

	// A cluster name as the text writes it, without trailing punctuation
	// ("free fallin.").
	const clusterNameIn = (strong) =>
		strong.textContent.trim().replace(/[.,;:!?]+$/, "");

	// Each cluster name in the text is underlined in its cluster's color.
	const colorClusterNames = (node) => {
		const colors = mapColors.byProgression;
		for (const strong of node.querySelectorAll("strong.progression")) {
			const name = clusterNameIn(strong);
			const color = [...colors].find(([progression]) =>
				sameClusterName(progression, name)
			)?.[1];
			if (color) strong.style.setProperty("--cluster-color", color);
			else strong.style.removeProperty("--cluster-color");
		}
	};

	const onTextClick = (event) => {
		const strong = event.target
			.closest("button")
			?.querySelector("strong.progression, strong.progressions");
		const cluster = strong?.textContent.trim();
		if (!cluster) return;
		cameraJumps = false;
		// Clicking the selected one again lets go of it: the map goes back
		// to the slide's own view.
		textFocusCluster =
			textFocusCluster !== undefined &&
			sameClusterName(textFocusCluster, cluster)
				? undefined
				: cluster;
		// A new cluster starts its first song, replacing whatever was playing
		// (or selected) in the last one; letting go stops it.
		const firstSong =
			textFocusCluster === undefined
				? undefined
				: featuredSongsOf(textFocusCluster)[0]?.songKey;
		if (firstSong !== explore.playingSongKey)
			explore.playSong(firstSong ?? null);
	};

	// A video in the text (not on the stage) shrinks to the room left under
	// it, so the text box takes its height from the layout, not from here.
	let textHasVideo = $derived(text.some((block) => block.type === "Video"));
	let textHeight = $state();
	// The text box as drawn, which lags textHeight while its height animates.
	let textBoxHeight = $state(0);
	// Incoming text only; textHeight also includes the outgoing text while it fades.
	let incomingTextHeight = $state(0);
	const TEXT_PADDING = 32;
	let clusterFrameEl = $state();
	let clusterFrameHeight = $state(0);
	// Consecutive slides showing the same stage component, the same family
	// of chart, the same focused cluster, or the whole map (fit: whole, which
	// fits under the text): the text box keeps the height of the longest of
	// their texts, so the stage, chart or map (the room left under the text)
	// stays put while it steps through them.
	const CHART_RUN_LAYOUTS = new Set([
		"effectiveProgressions",
		"effectiveProgressionsByDecade"
	]);
	// Not for texts with a list, which can fill the page and would leave the
	// other slides' cluster no room.
	const clusterRunKey = ({ text, map }) =>
		map?.focusCluster && !text.some((block) => block.type === "ol")
			? `cluster: ${map.focusCluster}`
			: null;
	const runKey = (slide) =>
		slide.stage?.component ??
		clusterRunKey(slide) ??
		(CHART_RUN_LAYOUTS.has(slide.map?.layout)
			? "effectiveProgressions"
			: slide.map?.fit === "whole" && slide.map?.holdView !== "true"
				? "wholeMap"
				: null);
	let stageRun = $derived.by(() => {
		const name = runKey(allSlides[mapSlideI]);
		if (!name) return [];
		let first = mapSlideI;
		let last = mapSlideI;
		while (first > 0 && runKey(allSlides[first - 1]) === name) first--;
		while (last < allSlides.length - 1 && runKey(allSlides[last + 1]) === name)
			last++;
		return last > first ? allSlides.slice(first, last + 1) : [];
	});
	// Measured off screen; only plain text and lists, so components in the
	// text aren't mounted twice.
	const MEASURED_BLOCK_TYPES = ["text", "ol", "NerdNote", "NotationText"];
	// Also the slides beside this one, so a slide's text height is known
	// the moment it arrives: otherwise the map would frame itself under the
	// last slide's text first, then move once the new text is measured.
	let measuredSlideIs = $derived.by(() => {
		const is = new Set();
		const runStart = stageRun.length ? allSlides.indexOf(stageRun[0]) : -1;
		stageRun.forEach((_, i) => is.add(runStart + i));
		for (let i = slideI - 1; i <= slideI + 1; i++) {
			if (i >= 0 && i < allSlides.length) is.add(i);
		}
		return [...is].sort((a, b) => a - b);
	});
	// The text box's height for each measured slide, by slide index.
	let measuredTextHeights = $state({});
	let reservedTextHeight = $derived(
		stageRun.length
			? Math.max(
					0,
					...stageRun.map((slide) =>
						Number(measuredTextHeights[allSlides.indexOf(slide)] ?? 0)
					)
				)
			: 0
	);
	// This slide's, when all of its text is measured off screen.
	let measuredTextBoxHeight = $derived(
		(text ?? []).every((block) => MEASURED_BLOCK_TYPES.includes(block.type))
			? measuredTextHeights[slideI] || 0
			: 0
	);
	// The height the text box is heading to (it animates there).
	let textBoxTarget = $derived(
		Math.max(textHeight ?? 0, reservedTextHeight) || null
	);

	let textBoxEl = $state();
	// Where the cluster frame ends once the text box finishes resizing, so the
	// map frames once instead of chasing the animation. Unrounded rects are read
	// together, then rounded, to avoid a pixel of wobble.
	// While the explore slide's search results are open they grow the text
	// box, and the map would shrink and re-fit under them; it keeps its frame
	// instead, the list drawn over the map.
	let searchResultsOpen = $state(false);
	// A picked artist's player keeps room for chords under their name, empty
	// until one plays (the name sits lowered over it): the map frames down
	// into it, the chords drawn over the map's bottom while they show. Held
	// whether or not one plays, so starting one doesn't re-fit the map.
	let artistChordsRoom = $state(0);
	let lastFocusFrame = null;
	let focusFrame = $derived.by(() => {
		void textBoxHeight;
		void clusterFrameHeight;
		if (!clusterFrameEl) return null;
		if (searchResultsOpen && lastFocusFrame) return lastFocusFrame;
		const frameRect = clusterFrameEl.getBoundingClientRect();
		const growth =
			text.length && (measuredTextBoxHeight || incomingTextHeight) && textBoxEl
				? Math.max(
						measuredTextBoxHeight || incomingTextHeight + TEXT_PADDING,
						reservedTextHeight
					) - textBoxEl.getBoundingClientRect().height
				: 0;
		const top = Math.round(frameRect.top + growth);
		const bottom = frameRect.bottom + (pickedArtist ? artistChordsRoom : 0);
		const height = Math.round(bottom) - top;
		// Exploring, a cluster sits low, its title just over the panel.
		lastFocusFrame =
			height > 0 ? { top, height, alignBottom: onExploreSlide } : null;
		return lastFocusFrame;
	});
	// Insets for rect-framed layouts: margin on the sides and bottom, gap below
	// the text box (or the stage video, which sits under it). "full" fills the screen.
	const MAP_FRAME_GAP = 12;
	const phone = new MediaQuery("(max-width: 600px)", false);
	let mapEdge = $derived(phone.current ? 8 : 14);
	let mapFrame = $derived({
		top:
			mapScene?.frame === "full" || !focusFrame
				? mapEdge
				: focusFrame.top +
					Math.max(0, storyMedia.videoBottomOffset, stageMap.frameTop) +
					MAP_FRAME_GAP,
		right: mapEdge,
		bottom: mapEdge,
		left: mapEdge
	});
	// What's explored, playing and open (see explore.svelte.ts). On the
	// explore slide any clicked cluster opens the panel and only panning or
	// zooming closes it; elsewhere only clusters with samples open it.
	const explore = createExplore({
		get exploreSlide() {
			return onExploreSlide;
		}
	});
	let activeCluster = $derived(focusedCluster ?? explore.clusterName);
	let showClusterPanel = $derived(activeCluster !== undefined);
	// An artist picked in search on the explore slide gets a panel of its
	// own: their name over the playing song's chords, and their songs with
	// samples to step through.
	let pickedArtist = $derived(
		onExploreSlide && activeCluster === undefined ? explore.artist : undefined
	);
	// Each song's map cluster (the biggest it's in), so a picked artist's
	// song without a sample still shows its progression's chords while its
	// chords are open.
	let clusterBySongKey = $state.raw(new Map());
	onMount(() => {
		let active = true;
		void loadHexMapSnapshot().then((snapshot) => {
			if (!active) return;
			const names = new Map();
			for (const cluster of snapshot.clusters) {
				for (const i of cluster.songIndexes) {
					const songKey = snapshot.songKeys[i];
					if (!names.has(songKey)) {
						names.set(songKey, { name: cluster.name });
					}
				}
			}
			clusterBySongKey = names;
		});
		return () => {
			active = false;
		};
	});
	// hidePlayer drops the focused cluster's player (its name, arrows and
	// chords) along with its featured songs on the map. The panel stays, empty,
	// so the map frames the cluster the same as when the player shows, and
	// the next slide's player doesn't shift everything.
	let playerHidden = $derived(
		mapScene?.player.hidden === true && focusedCluster !== undefined
	);

	// Hover links the explore panel's beeswarm and the map, both ways.
	let hoveredInBeeswarm = $state(null);
	let hoveredOnMap = $state(null);

	// Where the explored cluster's title sits under it on the map at dot
	// zoom: the player draws its header there instead of in the panel, and
	// its slot in the panel keeps the room.
	let titleAnchor = $state(null);
	let playerHeight = $state(0);
	let playerAnchor = $derived(
		explore.clusterName !== undefined ? titleAnchor : null
	);

	setContext("explore", {
		pickSong: (songKey, clusterName) =>
			explore.searchSong(songKey, clusterName),
		pickCluster: (clusterName) => explore.pickCluster(clusterName),
		pickArtist: (name, songKeys) => explore.pickArtist(name, songKeys),
		clearArtist: () => explore.clearArtist(),
		setResultsOpen: (shown) => (searchResultsOpen = shown),
		get artistName() {
			return explore.artist?.name;
		},
		get searchedSongKey() {
			return explore.searchedSongKey;
		}
	});

	// A new slide starts with nothing explored, playing or open, on its own
	// focusCluster.
	// Coming from a slide with no map, the map appears already on its
	// focusCluster instead of zooming there; every other move animates. Its
	// songs move there too, unless the map wasn't showing at all.
	let cameraJumps = $state(false);
	let layoutJumps = $state(false);
	// backdrop: the map sits at 20% behind the slide's text. It fades down
	// before the text shows. Leaving the slide, the text fades out first,
	// then the map fades back up, then the slide changes (another tap
	// meanwhile leaves at once); into a slide with afterMove, the map fades up
	// as it moves, since the rest waits for it anyway. "withText" instead waits for the map to come
	// to rest (e.g. zoom out), then fades it down, more slowly and to 30%, as
	// the text shows. From one backdrop slide into a "withText" one, the map
	// stays down throughout.
	const MAP_BACKDROP_FADE_MS = 400;
	const TEXT_LEAVE_MS = 150;
	let textLeaving = $state(false);
	let backdropLifted = $state(false);
	// Arrived from a slide whose map was already down.
	let backdropCarried = $state(false);
	let backdropTimer;
	let mapBackdrop = $derived.by(() => {
		const backdrop = allSlides[slideI].map?.backdrop;
		if (backdropLifted) return false;
		if (backdrop === "withText") return backdropCarried || !slideText.waiting;
		return backdrop === "true";
	});
	$effect(() => () => clearTimeout(backdropTimer));
	const goToSlide = (i) => {
		if (i === slideI) return;
		clearTimeout(backdropTimer);
		const keepsBackdrop =
			mapBackdrop && allSlides[i].map?.backdrop === "withText";
		if (mapBackdrop && !textLeaving && !keepsBackdrop) {
			textLeaving = true;
			const fadesUpMoving = i > slideI && allSlides[i].map?.afterMove;
			backdropTimer = setTimeout(() => {
				if (fadesUpMoving) {
					goToSlide(i);
					return;
				}
				backdropLifted = true;
				backdropTimer = setTimeout(() => goToSlide(i), MAP_BACKDROP_FADE_MS);
			}, TEXT_LEAVE_MS);
			return;
		}
		textLeaving = false;
		backdropLifted = false;
		if (window.scrollY > 0) window.scrollTo({ top: 0 });
		footerOpen = false;
		footerReached = false;
		backdropCarried = keepsBackdrop;
		cameraJumps = mapScene === null;
		layoutJumps = !mapShown;
		const zoomsAfterMove =
			i > slideI && allSlides[i].map?.zoomAfterMove === "true";
		previousSlideI = slideI;
		slideI = i;
		zoomHeldMoved = false;
		clearTimeout(zoomHeldTimer);
		zoomHeld = zoomsAfterMove;
		// never stuck zoomed out
		if (zoomsAfterMove) zoomHeldTimer = setTimeout(releaseZoom, 5000);
		explore.reset();
		storyMedia.stoppedVideoId = null;
		slideText.arrive();
		// after arrive(), which restarts the text's wait
		if (allSlides[i].map?.backdrop === "true") {
			holdTextFor(MAP_BACKDROP_FADE_MS);
		}
	};

	// The map zooms on wheels and pinches over its canvas. Anything drawn
	// over it (cluster titles, labels, the panel and its player) would catch
	// them instead, and a pinch (a ctrl-wheel) would zoom the whole page.
	// So: a pinch never zooms the page, and goes to the map; a plain wheel
	// over the map's overlays or the panel does too.
	let mapLayerEl = $state();
	// Songs a slide anchors are drawn over the page, so the map shows
	// whenever there are any, to let them travel to and from it.
	let mapShown = $derived(mapScene !== null || songDots.anchors.size > 0);
	let pinCanvasEl = $state();
	const onWindowWheel = (event) => {
		const canvas = mapLayerEl?.querySelector("canvas");
		const pinch = event.ctrlKey;
		if (pinch) event.preventDefault();
		if (!canvas || event.target === canvas || mapScene === null) return;
		const overMap =
			mapLayerEl.contains(event.target) ||
			event.target.closest?.("[data-wheel-to-map]");
		if (!pinch && !overMap) return;
		event.preventDefault();
		canvas.dispatchEvent(new WheelEvent("wheel", event));
	};
	// With the footer open, a wheel over the map (while the tabs scroll it
	// away) doesn't reach it to zoom it.
	const onFooterWheel = (event) => {
		if (!footerOpen) return;
		if (event.ctrlKey) event.preventDefault();
		event.stopPropagation();
	};
	// Safari's trackpad pinch also sends its own gesture events, which zoom
	// the page unless cancelled.
	const preventPageZoom = (event) => event.preventDefault();
	$effect(() => {
		// not passive, or preventDefault can't stop the page zooming
		window.addEventListener("wheel", onFooterWheel, {
			capture: true,
			passive: false
		});
		window.addEventListener("wheel", onWindowWheel, { passive: false });
		window.addEventListener("gesturestart", preventPageZoom);
		window.addEventListener("gesturechange", preventPageZoom);
		return () => {
			window.removeEventListener("wheel", onFooterWheel, { capture: true });
			window.removeEventListener("wheel", onWindowWheel);
			window.removeEventListener("gesturestart", preventPageZoom);
			window.removeEventListener("gesturechange", preventPageZoom);
		};
	});

	const INTERACTIVE =
		'a, button, input, label, select, textarea, audio, video, [tabindex]:not([tabindex="-1"]), [data-chords-drawer], [role="dialog"]';
	let articleEl = $state();

	// article is pointer-events: none, so most "blank space" clicks land on
	// the body or the map beneath it; listen on the window to catch them all
	const onWindowClick = (event) => {
		// the copy's <a href=#methods> links open the methods over the page
		const path = event.composedPath();
		if (path.some((el) => el.matches?.('a[href="#methods"]'))) {
			event.preventDefault();
			methodsOpen = true;
			return;
		}
		// use the dispatch-time path: handlers like the mute toggle can swap
		// out event.target before the click bubbles here
		if (path.some((el) => el.matches?.(INTERACTIVE))) return;
		// the title slide has no arrows: a click anywhere enters the piece
		if (slideI === 0) {
			onTap("right");
			return;
		}
		stopAllAudio();
		// the map clears its own song on background clicks
		if (articleEl?.contains(event.target)) explore.stopPlaying();
	};

	// An outgoing stage fades out over the incoming one, except the title
	// card: the next slide's text pushes the stage down as it leaves, so a
	// fade would show it sliding. Checked on the leaving node itself, since
	// the slide has already changed by now.
	const leaveStage = (node) =>
		node.querySelector(".landing-root")
			? { duration: 0 }
			: fade(node, { duration: 250 });

	// A click anywhere on the title slide enters the piece, so it all looks
	// clickable.
	$effect(() => {
		document.body.classList.toggle("click-anywhere", slideI === 0);
		return () => document.body.classList.remove("click-anywhere");
	});

	const onTap = (dir) => {
		// the arrow keys still call this while the methods are open
		if (methodsOpen) return;
		if (dir === "down") {
			if (onExploreSlide && !onFooter) scrollToFooter();
			return;
		}
		if (dir === "up") {
			if (onFooter) scrollToStory();
			return;
		}
		// the story's tabs are scrolled away with it
		if (onFooter) return;
		if (dir === "right" && slideI < allSlides.length - 1) {
			// entering the piece from the title slide turns the sound on
			if (slideI === 0) audio.muted = false;
			goToSlide(slideI + 1);
		} else if (dir === "left" && slideI > 0) {
			goToSlide(slideI - 1);
		}
	};
</script>

<Tap
	ontap={onTap}
	size="64px"
	showArrows
	directions={onExploreSlide
		? ["left", "right", "up", "down"]
		: ["left", "right"]}
	disable={[
		...(explore.chordsSongKey || methodsOpen || slideI === 0 || onFooter
			? ["left", "right"]
			: slideI === allSlides.length - 1
				? ["right"]
				: []),
		...(methodsOpen || !onFooter ? ["up"] : []),
		...(explore.chordsSongKey || methodsOpen || onFooter ? ["down"] : [])
	]}
	arrowStroke="#fff"
	notch
	pan={slideI === 1}
	enableKeyboard={true}
/>

<div
	class="map-layer"
	class:scrolls={footerOpen}
	bind:this={mapLayerEl}
	class:visible={mapShown}
	class:backdrop={mapBackdrop}
	class:backdrop-with-text={mapBackdrop &&
		allSlides[slideI].map?.backdrop === "withText"}
	class:faded={overlay}
	aria-hidden={!mapShown}
>
	<HexMap
		scene={mapScene ?? STAGE_SCENE}
		{focusFrame}
		{mapFrame}
		instantCamera={cameraJumps}
		instantLayout={layoutJumps}
		theme="dark"
		playingSongKey={stagePlays
			? stageMap.playingSongKey
			: (explore.playingSongKey ?? null)}
		playingClipProgressFraction={stagePlays
			? stageMap.progressFraction
			: audio.clipProgressFraction}
		onSampleClick={stageMap.onSongClick ?? explore.playSong}
		exploredClusterName={explore.clusterName ?? null}
		fadeOtherClusters={onExploreSlide && showClusterPanel}
		onClusterFocus={(cluster) => {
			cameraJumps = false;
			textFocusCluster = cluster ?? undefined;
		}}
		searchedSongKey={explore.searchedSongKey ?? null}
		emphasizedSongKeys={explore.artist?.songKeys ?? null}
		onClusterPick={explore.pickCluster}
		onUserMove={explore.userMoved}
		chordsSongKey={explore.chordsSongKey ?? null}
		onSongChordsToggle={onExploreSlide ? explore.toggleChords : undefined}
		linkedSongKey={hoveredInBeeswarm}
		onSongHover={(songKey) => (hoveredOnMap = songKey)}
		spotlitSongKey={mediaSpotlitSongKey}
		{ghostSongs}
		{flashSongKeys}
		{litSongKeys}
		onMovingChange={(moving) => (mapMoving = moving)}
		holdHexes={zoomHeld}
		onStagedRevealChange={(running) => (mapRevealRunning = running)}
		onExploredTitleAnchor={(anchor) => (titleAnchor = anchor)}
		pinCanvas={pinCanvasEl}
		introduceAnchoredSongs={stageArrivesForward}
	/>
</div>

<svelte:window onclick={onWindowClick} bind:scrollY bind:innerHeight />

<!-- Played by clicking their dots; the progress ring is the only UI -->
{#if copyScene && copyScene.songs.playable.length > 0 && !showClusterPanel && !pickedArtist}
	<Player
		songKeys={copyScene.songs.playable}
		headless
		bind:playingSongKey={explore.playingSongKey}
	/>
{/if}

<article bind:this={articleEl}>
	<Chapters activeSlide={slideI} {sections} onselect={goToSlide} />

	<div
		class="overlay"
		class:visible={OverlayComponent}
		class:list={overlayComponentName === "List"}
	>
		{#if OverlayComponent}
			<OverlayComponent {...overlayProps} />
		{/if}
	</div>

	{#if text.length}
		<!-- clicks are delegated from the <button>s inside, which handle keys -->
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
		<div
			class="text frosted"
			class:empty={slideText.waiting && !slideText.firstBlockLeads}
			class:leaving={textLeaving}
			class:resizes-unseen={slideText.waiting &&
				stageArrivesForward &&
				!songDots.arrived}
			class:map-moving={mapMoving}
			bind:this={textBoxEl}
			onclick={onTextClick}
			style:height={textBoxTarget && !textHasVideo
				? `${textBoxTarget}px`
				: null}
			bind:clientHeight={textBoxHeight}
			in:fade={{ duration: 250 }}
		>
			<div
				class="text-inner"
				bind:this={textInnerEl}
				bind:clientHeight={textHeight}
			>
				<!-- DEV-ONLY-REMOVE-BEFORE-PUBLISH (4/4): unwrap this key block -->
				{#key textRemount}
					{#key text}
						<div
							class:waiting={slideText.waiting}
							class:leaving={textLeaving}
							class:first-block-leads={slideText.firstBlockLeads}
							class:with-video={textHasVideo}
							in:arriveText
							out:fade={{ duration: 150 }}
							bind:clientHeight={incomingTextHeight}
							{@attach chordify}
							{@attach colorClusterNames}
						>
							<CMS content={text} {components} />
						</div>
					{/key}
				{/key}
			</div>
		</div>
	{/if}

	{#if measuredSlideIs.length}
		<!-- every text in the stage run (to find the tallest) and the slides
		     beside this one, laid out like the real one but hidden -->
		<div class="text text-measure" aria-hidden="true">
			{#each measuredSlideIs as slideIndex (slideIndex)}
				{@const slide = allSlides[slideIndex]}
				<div
					class="text-inner"
					bind:clientHeight={measuredTextHeights[slideIndex]}
				>
					<div {@attach chordify}>
						<CMS
							content={(slide.text ?? []).filter((block) =>
								MEASURED_BLOCK_TYPES.includes(block.type)
							)}
							{components}
						/>
					</div>
				</div>
			{/each}
		</div>
	{/if}

	<div class="stage" bind:this={stageEl}>
		<div
			class="main"
			bind:this={clusterFrameEl}
			bind:clientHeight={clusterFrameHeight}
		>
			{#key StageComponent}
				<div
					class="stage-slot"
					class:awaiting-map={stageWaits}
					class:clear-tabs={stageComponentName !== "Landing"}
					out:leaveStage
				>
					{#if StageComponent}
						<!-- a fresh <video>/<track> per video, or the old track's cues linger -->
						{#key stageProps.videoId}
							<StageComponent
								{...stageProps}
								onStage
								arrivingForward={stageArrivesForward}
							/>
						{/key}
					{/if}
				</div>
			{/key}
		</div>

		{#if showClusterPanel}
			<div
				class="panel"
				class:explore={onExploreSlide}
				class:empty={playerHidden && !onExploreSlide}
				data-wheel-to-map
				in:fade={{ duration: 300, delay: 800 }}
			>
				<!-- keeps the player's room while it's drawn under its cluster -->
				{#if !playerHidden}
					<div
						class="player-slot"
						style:min-height={playerAnchor ? `${playerHeight}px` : null}
						in:fade={{ duration: 300 }}
					>
						<Player
							cluster={activeCluster}
							bind:playingSongKey={explore.playingSongKey}
							bind:height={playerHeight}
							anchor={playerAnchor}
							chordsOpen={explore.chordsSongKey !== undefined &&
								explore.chordsSongKey === explore.playingSongKey}
							onToggleChords={onExploreSlide ? explore.toggleChords : null}
						/>
					</div>
				{/if}
				{#if onExploreSlide}
					<ClusterBeeswarm
						cluster={activeCluster}
						playingSongKey={explore.playingSongKey ?? null}
						mapHoveredSongKey={hoveredOnMap}
						selectedSongKey={explore.chordsSongKey ?? null}
						onHoverSong={(songKey) => (hoveredInBeeswarm = songKey)}
						onPlaySong={(songKey) =>
							explore.playSong(
								songKey === explore.playingSongKey ? null : songKey
							)}
						onOpenChords={(songKey) => {
							explore.stopPlaying();
							explore.toggleChords(songKey);
						}}
					/>
				{/if}
			</div>
		{:else if pickedArtist}
			<!-- the player and their progressions bar, in only their own room
			     (not the explore panel's, which a beeswarm fills) -->
			<div class="panel artist" data-wheel-to-map in:fade={{ duration: 300 }}>
				<div class="player-slot">
					{#key pickedArtist.name}
						<Player
							songKeys={pickedArtist.songKeys}
							title={pickedArtist.name}
							chordsCluster={explore.chordsSongKey
								? clusterBySongKey.get(explore.chordsSongKey)?.name
								: undefined}
							bind:playingSongKey={explore.playingSongKey}
							bind:height={playerHeight}
							bind:lowerBy={artistChordsRoom}
							chordsOpen={explore.chordsSongKey !== undefined &&
								explore.chordsSongKey === explore.playingSongKey}
							onToggleChords={explore.toggleChords}
						/>
					{/key}
				</div>
				<ArtistProgressions songKeys={pickedArtist.songKeys} />
			</div>
		{/if}
	</div>
</article>

{#if onExploreSlide}
	<div
		class="page-footer"
		class:closed={!footerOpen}
		bind:this={footerEl}
		bind:clientHeight={footerHeight}
		transition:fade={{ duration: 250 }}
	>
		<Footer />
	</div>
{/if}

<canvas
	class="song-pins"
	class:scrolls={footerOpen}
	bind:this={pinCanvasEl}
	aria-hidden="true"
></canvas>

{#if explore.chordsSongKey}
	<SongChordsDrawer
		songId={explore.chordsSongKey}
		onClose={() => explore.openChords(undefined)}
		onPickSong={(songId) => {
			explore.openChords(songId);
			explore.searchSong(songId);
		}}
		onViewArtist={(name, songKeys) => explore.pickArtist(name, songKeys)}
	/>
{/if}

<IntroHints {slideI} />

<MethodsModal
	bind:open={methodsOpen}
	showButton={onExploreSlide && !onFooter}
/>

<!-- not on the title slide: entering the piece turns the sound on -->
{#if slideI !== 0}
	<button
		class="mute-toggle"
		aria-label="Mute"
		aria-pressed={audio.muted}
		onclick={() => (audio.muted = !audio.muted)}
	>
		{@html audio.muted ? mutedSvg : unmutedSvg}
	</button>
{/if}

<style>
	.map-layer {
		position: fixed;
		inset: 0;
		opacity: 0;
		visibility: hidden;
		transition:
			opacity 400ms ease,
			visibility 0s 400ms;
	}

	.map-layer.visible {
		opacity: 1;
		visibility: visible;
		transition: opacity 400ms ease;
	}

	/* MAP_BACKDROP_FADE_MS is this fade's duration */
	.map-layer.backdrop {
		opacity: 0.2;
	}

	.map-layer.backdrop-with-text {
		opacity: 0.3;
		transition: opacity 900ms ease;
	}

	.map-layer.faded {
		opacity: 0.3;
	}

	/* with the footer open, the map is in the page's flow, over the first
	   screen, and scrolls up and away above the footer; seamless to switch,
	   since it opens and closes at the top */
	.map-layer.scrolls,
	.song-pins.scrolls {
		position: absolute;
		height: 100svh;
	}

	/* the overview inset is fixed to the screen: it would stay over the footer */
	.map-layer.scrolls :global(.inset) {
		display: none;
	}

	article {
		position: relative;
		z-index: var(--z-top);
		height: 100svh;
		display: flex;
		flex-direction: column;
		pointer-events: none;
		overflow: clip;
	}

	article
		:global(
			:is(
				a,
				button,
				input,
				select,
				textarea,
				label,
				audio,
				video,
				[tabindex]:not([tabindex="-1"])
			)
		) {
		pointer-events: auto;
	}

	.text {
		width: 100%;
		max-width: var(--col-width);
		margin: 0 auto;
		pointer-events: auto;
		font-size: clamp(0.875rem, min(2.5svh, 4vw), 1.25rem);
		flex: none;
		transition:
			height 400ms ease,
			opacity 400ms ease;
	}

	/* the stage below is hidden until its songs' dots land: once the last one
	   has faded out, it goes straight to its place, so nothing in it (nor the
	   dots' destination) slides as the box resizes */
	.text.resizes-unseen {
		transition: height 0s 100ms;
	}

	/* a video under the text: the box may shrink to the screen, and everything
	   down to the video is a flex column so only the video gives way. Margins
	   don't collapse there, so paragraphs keep just their top one. */
	.text:has(.with-video) {
		flex: 0 1 auto;
		min-height: 0;
		display: flex;
		flex-direction: column;
	}

	.text:has(.with-video) .text-inner {
		min-height: 0;
		grid-template-rows: minmax(0, 1fr);
		padding-bottom: 0;
	}

	.text-inner > div.with-video {
		min-height: 0;
		display: flex;
		flex-direction: column;
		/* the video works out its natural height from this width */
		container-type: inline-size;
	}

	.text-inner > div.with-video > :global(p) {
		margin-bottom: 0;
	}

	/* little room even for the text */
	@media (max-width: 600px) and (max-height: 700px), (max-height: 500px) {
		.text-inner > div.with-video > :global(p) {
			margin-top: 0.5rem;
		}
	}

	/* no lone last word (or chord) on a line; on .text, so the off-screen
	   measuring copy wraps the same way */
	.text :global(p) {
		text-wrap: pretty;
	}

	/* bigger chords than elsewhere (app.css), the lettering more than the
	   swatch; margins keep the room they take in a line, so lines stay even */
	.text :global(:is(span.chord, span.chords) svg) {
		--chord-label-size: 1.65rem;
		width: 2.8em;
		height: 2.8em;
		margin: -0.9em -0.525em;
	}

	.text-measure {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		visibility: hidden;
		pointer-events: none;
	}

	/* sides: at least --tab-clearance from the screen's edge; (100vw - 100%)
	   / 2 is the room already outside the column (% is the column's width),
	   so wide screens keep 1rem */
	.text-inner {
		padding: 1rem;
		padding-inline: max(1rem, calc(var(--tab-clearance) - (100vw - 100%) / 2));
		display: grid;
	}

	.text-inner > div {
		grid-area: 1 / 1;
	}

	/* waits for the map and stage to come to rest, then fades in */
	.text-inner > div,
	.text-inner > div.first-block-leads > :global(*) {
		transition: opacity 400ms ease;
	}

	/* TEXT_LEAVE_MS: gone before a backdrop map fades back up */
	.text-inner > div.leaving {
		opacity: 0;
		transition: opacity 150ms ease;
	}

	/* a leading first block doesn't wait */
	.text-inner > div.waiting:not(.first-block-leads),
	.text-inner > div.waiting.first-block-leads > :global(:not(:first-child)) {
		opacity: 0;
		visibility: hidden;
		transition: none;
	}

	/* no blur over the map while the box is empty for more than a moment */
	.text.frosted::before {
		transition: opacity 400ms ease;
	}

	.text.frosted.empty::before {
		opacity: 0;
		transition-delay: 300ms;
	}

	/* TEXT_LEAVE_MS: the text's blur over a backdrop map goes with it */
	.text.frosted.leaving::before {
		opacity: 0;
	}

	/* the text waits out the map's move: drop the blur along with the text */
	.text.frosted.leaving::before,
	.text.frosted.empty.map-moving::before {
		transition: opacity 150ms ease;
	}

	.stage {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
	}

	/* one cell, so an outgoing stage fades out over the incoming one */
	.main {
		flex: 1;
		min-height: 0;
		display: grid;
		grid-template: minmax(0, 1fr) / minmax(0, 1fr);
	}

	.stage-slot {
		grid-area: 1 / 1;
		min-height: 0;
		transition: opacity 400ms ease;
	}

	/* clear of the prev/next tabs: with each stage component's own 1rem
	   gutter, its content keeps --tab-clearance from the screen's edge, like
	   the text's. The title slide has no tabs. */
	.stage-slot.clear-tabs {
		padding-inline: calc(var(--tab-clearance) - 1rem);
	}

	/* hidden at once, then faded in once the map and dots are there */
	.stage-slot.awaiting-map {
		opacity: 0;
		visibility: hidden;
		transition: none;
	}

	/* the player's height plus a small margin, held even when it's empty */
	.panel {
		flex: none;
		min-height: 9.5rem;
		pointer-events: auto;
	}

	/* keeps the chords above the mute button and its sound hint (IntroHints) */
	@media (max-width: 600px) {
		.panel {
			min-height: 30svh;
		}
	}

	/* holds the player's room without catching hovers meant for the map */
	.panel.empty {
		pointer-events: none;
	}

	/* the beeswarm below the chords sets the explore panel's height */
	.panel.explore {
		min-height: 30svh;
		padding-bottom: 1rem;
	}

	/* the artist player, clear of the screen's bottom edge. The map frames
	   down into its empty chords room, so clicks and drags there go through
	   to the map; its buttons still take them (article's rule above). */
	.panel.artist {
		min-height: 0;
		padding-bottom: 1.75rem;
		pointer-events: none;
	}

	@media (max-width: 600px) {
		.panel.artist {
			padding-bottom: 3.25rem;
		}
	}

	/* opaque, over the fixed map and song pins it scrolls up across */
	.page-footer {
		position: relative;
		z-index: calc(var(--z-top) + 2);
		background: var(--color-bg);
		/* covers the screen once scrolled to; what doesn't fit scrolls inside */
		height: 100svh;
		overflow-y: auto;
		overscroll-behavior: contain;
	}

	:global(html.scroll-locked) {
		overflow: hidden;
	}

	/* mounted, so its stories load once, but taking no room to scroll into */
	.page-footer.closed {
		display: none;
	}

	.song-pins {
		position: fixed;
		inset: 0;
		width: 100%;
		height: 100%;
		z-index: calc(var(--z-top) + 1);
		pointer-events: none;
	}

	.overlay {
		position: fixed;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		display: flex;
		justify-content: center;
		background: var(--color-gray-800);
		padding: 1rem;
		box-shadow:
			0 2px 4px rgba(0, 0, 0, 0.2),
			0 8px 16px rgba(0, 0, 0, 0.25),
			0 24px 48px rgba(0, 0, 0, 0.35),
			inset 0 0 0 1px rgba(255, 255, 255, 0.06);
		z-index: var(--z-overlay);
		opacity: 0;
		transition: opacity 0.3s;
		pointer-events: none;
		max-width: 100%;
		max-height: 80svh;
		overflow: scroll;
	}

	.overlay.list {
		height: 450px;
	}

	.overlay.visible {
		opacity: 1;
		pointer-events: auto;
	}

	.text :global(button) {
		font-family: var(--font-mono);
	}

	/* cluster names, lightly underlined in their cluster's color */
	.text :global(strong.progression) {
		text-decoration-line: underline;
		text-decoration-color: color-mix(
			in srgb,
			var(--cluster-color, transparent) 70%,
			transparent
		);
		text-decoration-thickness: 0.16em;
		/* unbroken where letters sit on it */
		text-decoration-skip-ink: none;
		/* on the baseline, not below the descenders */
		text-underline-offset: 0;
	}

	/* room for inline cluster buttons, on slides whose text has them. Set
	   on each slide's own text, since the outgoing and incoming text briefly
	   overlap while they fade. */
	.text-inner > div:has(:global(button strong.progression)) {
		line-height: 2.2;
	}

	/* the cluster the map is on */
	.text :global(button.selected),
	.text :global(button.selected:hover) {
		background: var(--color-fg);
		color: var(--color-bg);
		border-color: var(--color-fg);
	}

	/* numbers drawn as ::before, not ::marker, so they start flush with the
	   text's left edge (a marker hangs right-aligned outside the padding, past
	   it at this size); wrapped lines still indent under the item's text */
	.text :global(ol) {
		--num-width: 1.1em;
		font-size: var(--36px);
		font-family: var(--font-serif);
		margin-top: 1.25rem;
		padding-left: var(--num-width);
		list-style: none;
		counter-reset: item;
	}

	.text :global(ol > li) {
		counter-increment: item;
	}

	.text :global(ol > li)::before {
		content: counter(item) ".";
		display: inline-block;
		width: var(--num-width);
		margin-left: calc(-1 * var(--num-width));
	}

	/* hand-drawn strike: an SVG stroke stretched across each line of text
	   (box-decoration-break: clone gives every wrapped line its own stroke).
	   stroke colour is hardcoded (light gray); data URIs can't read CSS vars */
	.text :global(s) {
		--strike: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 20' preserveAspectRatio='none'%3E%3Cpath d='M3 13 C 30 10, 55 12, 90 10.5 S 150 8, 197 7' fill='none' stroke='%23d4d4d8' stroke-width='2.5' stroke-linecap='round' vector-effect='non-scaling-stroke'/%3E%3C/svg%3E");
		/* the text itself is painted as a text-clipped background layer, so the
		   strike (first layer = topmost) draws over the glyphs, not behind them */
		color: transparent;
		text-decoration: none;
		/* .frosted's dark text-shadow paints above background layers, which
		   would darken the clipped text and punch gaps in the strike */
		text-shadow: none;
		background:
			var(--strike) no-repeat 0 60% / 100% 0.45em,
			linear-gradient(var(--color-fg-light), var(--color-fg-light));
		-webkit-background-clip: border-box, text;
		background-clip: border-box, text;
		padding-inline: 0.12em;
		margin-inline: -0.12em;
		-webkit-box-decoration-break: clone;
		box-decoration-break: clone;
	}

	/* vary the stroke per item so stacked strikes don't look stamped */
	.text :global(li:nth-child(3n + 2) s) {
		--strike: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 20' preserveAspectRatio='none'%3E%3Cpath d='M2 9 C 40 11, 70 8.5, 110 10 S 170 12.5, 198 10' fill='none' stroke='%23d4d4d8' stroke-width='2.5' stroke-linecap='round' vector-effect='non-scaling-stroke'/%3E%3C/svg%3E");
	}

	.text :global(li:nth-child(3n) s) {
		--strike: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 20' preserveAspectRatio='none'%3E%3Cpath d='M4 11 C 35 12.5, 60 9, 100 9.5 C 140 10, 165 7.5, 196 9' fill='none' stroke='%23d4d4d8' stroke-width='2.5' stroke-linecap='round' vector-effect='non-scaling-stroke'/%3E%3C/svg%3E");
	}

	.text :global(li:has(s))::before {
		color: var(--color-fg-light);
	}

	.text :global(span.dim) {
		opacity: 0.6;
	}

	/* fade the number's color to match span.dim */
	.text :global(li:has(span.dim))::before {
		color: color-mix(in srgb, currentColor 60%, transparent);
	}

	.text :global(span.small) {
		display: block;
		font-size: var(--12px);
		line-height: 2;
		opacity: 0.75;
	}

	:global(body.click-anywhere),
	:global(body.click-anywhere *) {
		cursor: pointer !important;
	}

	/* A playable song's dot on the map, inline in the copy: a white ring
	   around a play triangle (see drawPlayIcon in songMark.ts). */
	.text :global(span.play-icon) {
		position: relative;
		display: inline-block;
		width: 1.25em;
		height: 1.25em;
		vertical-align: -0.3em;
		border: 0.125em solid #fff;
		border-radius: 50%;
	}

	.text :global(span.play-icon)::after {
		content: "";
		position: absolute;
		top: 50%;
		left: 54%;
		width: 0.45em;
		height: 0.5em;
		background: #fff;
		clip-path: polygon(0 0, 100% 50%, 0 100%);
		transform: translate(-50%, -50%);
	}

	.text :global(h2) {
		font-family: var(--font-serif);
		font-weight: bold;
	}

	.mute-toggle {
		position: fixed;
		right: 1rem;
		bottom: 1rem;
		z-index: var(--z-overlay);
		width: 2.5rem;
		height: 2.5rem;
		padding: 0.375rem;
	}

	.mute-toggle[aria-pressed="true"] {
		background: var(--color-gray-200);
		border-color: var(--color-gray-200);
		color: var(--color-gray-900);
	}

	.mute-toggle[aria-pressed="true"]:hover {
		background: var(--color-gray-300);
		border-color: var(--color-gray-300);
	}

	.mute-toggle :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		fill: currentColor;
	}
</style>
