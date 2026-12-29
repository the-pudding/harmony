import fs from "fs";
import path from "path";
import { error, json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types.js";
import { REVIEW_SONG_KEY_PATTERN } from "../../../../../data/songReview.js";

// Dev only: songs.json doesn't carry the tab's URL, so read it from the chart
// harmony-data scraped.
export const prerender = false;

const CHARTS_DIR = path.join(process.cwd(), "../harmony-data/songs/corrected");

// ?song=<key> gives that song's Ultimate Guitar URL, or null.
export const GET: RequestHandler = async ({ url }) => {
	const songKey = url.searchParams.get("song") ?? "";
	if (!REVIEW_SONG_KEY_PATTERN.test(songKey)) error(400, "Bad song key");
	const filePath = path.join(CHARTS_DIR, `${songKey}.json`);
	const chart = fs.existsSync(filePath)
		? JSON.parse(fs.readFileSync(filePath, "utf-8"))
		: null;
	return json({ url: chart?.url ?? null });
};
