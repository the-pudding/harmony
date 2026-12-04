import fs from "fs";
import path from "path";
import { json } from "@sveltejs/kit";
import {
	isVideoSongMarks,
	VIDEO_MARKS_DIRECTORY
} from "$data/videoSongMarks.js";
import { formatJsonLikeRepo } from "../../formatJsonLikeRepo.js";
import type { RequestHandler } from "./$types.js";

// Dev-only, like ../+server.ts: writes src/data/video-marks/{video}.json,
// where each song starts in a full video (marked on the Mark songs tab).
// The static build drops this route.
export const prerender = false;

const MARKS_DIRECTORY = path.join(process.cwd(), VIDEO_MARKS_DIRECTORY);

export const POST: RequestHandler = async ({ request }) => {
	const marks: unknown = await request.json();
	if (!isVideoSongMarks(marks)) {
		return json({ error: "not a video's song marks" }, { status: 400 });
	}
	const filePath = path.join(MARKS_DIRECTORY, `${marks.video}.json`);
	if (path.dirname(filePath) !== MARKS_DIRECTORY) {
		return json({ error: "invalid video name" }, { status: 400 });
	}
	fs.mkdirSync(MARKS_DIRECTORY, { recursive: true });
	fs.writeFileSync(filePath, await formatJsonLikeRepo(marks));
	return json({ path: path.relative(process.cwd(), filePath) });
};
