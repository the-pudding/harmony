import {
	OUTLINE_GLOW_BLUR,
	OUTLINE_WIDTH,
	OUTLINED_POINT_RADIUS,
	PLAYING_GLOW_BLUR
} from "../constants.js";
import { lerp, type PointStyle } from "../pointStyle.js";
import { isOnScreen } from "../viewport.js";
import { drawnIndexOf, screenOfIndex, type Scene } from "./scene.js";
import { drawSongDot, type MarkIcon, type Playback } from "./songMark.js";

// A marker's glow and white ring: smaller markers get thinner ones, and
// emphasis (0 to 1, spotlit) grows them to the playing look. A spotlit song
// that isn't outlined has neither until it's emphasized.
export const markerWidths = ({
	restingRadius,
	emphasis,
	outlined
}: {
	restingRadius: number;
	emphasis: number;
	outlined: boolean;
}): { glowBlur: number; outlineWidth: number } => {
	const size = Math.min(1, restingRadius / OUTLINED_POINT_RADIUS);
	return {
		glowBlur: lerp(
			outlined ? OUTLINE_GLOW_BLUR * size : 0,
			PLAYING_GLOW_BLUR,
			emphasis
		),
		outlineWidth: outlined
			? lerp(OUTLINE_WIDTH * size, OUTLINE_WIDTH, emphasis)
			: OUTLINE_WIDTH * emphasis
	};
};

// Marked songs: a white glow, then the song's fill inside a white ring. A
// playable song shows a play icon; the playing one, its progress
// ring and a pause icon.
export const drawMarkedSongs = (
	scene: Scene,
	{
		style,
		innerFill,
		hoveredSongKey,
		isPlayable,
		playingSongKey,
		playback,
		restingAlpha = 1
	}: {
		style: PointStyle;
		innerFill: (songKey: string) => string;
		hoveredSongKey: string | null;
		// Playable songs always show a play icon (brighter when hovered).
		isPlayable: (songKey: string) => boolean;
		playingSongKey: string | null;
		playback: Playback;
		// Scales every marker but the hovered and playing ones (1: none).
		restingAlpha?: number;
	}
) => {
	const { context, viewport } = scene;
	for (const songKey of style.markedInDrawOrder()) {
		if (style.isPinned(songKey)) continue;
		const index = drawnIndexOf(scene, songKey);
		if (index === -1) continue;
		const screen = screenOfIndex(scene, index);
		const radius = style.radiusFor(songKey);
		const emphasis = style.emphasisFor(songKey);
		const outlined = style.isOutlined(songKey);
		// A song losing its outline keeps a ring and glow that thin out with it.
		const outlineFade = style.outlineFadeFor(songKey);
		const widths = markerWidths({
			restingRadius: style.restingRadiusFor(songKey),
			emphasis,
			outlined: outlined || outlineFade > 0
		});
		const fading = !outlined && outlineFade > 0;
		const scale = fading ? Math.max(outlineFade, emphasis) : 1;
		const glowBlur = widths.glowBlur * scale;
		const outlineWidth = widths.outlineWidth * scale;
		if (!isOnScreen(viewport, screen, radius + glowBlur)) continue;
		const resting =
			songKey === hoveredSongKey || songKey === playingSongKey
				? 1
				: restingAlpha;
		const alpha = style.alphaFor(songKey) * scene.alpha[index] * resting;
		const iconFor = (): MarkIcon => {
			if (songKey === playingSongKey) {
				return emphasis > 0
					? { kind: "playing", emphasis, playback }
					: { kind: "none" };
			}
			return outlined && isPlayable(songKey)
				? { kind: "play", alpha: songKey === hoveredSongKey ? 1 : 0.7 }
				: { kind: "none" };
		};

		drawSongDot(
			context,
			{ x: screen.x, y: screen.y, r: radius },
			{
				fill: innerFill(songKey),
				alpha,
				glowBlur,
				outlineWidth,
				icon: iconFor()
			}
		);
	}
};
