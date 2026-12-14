import fs from "fs";
import path from "path";
import { error, json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types.js";
import { REVIEW_SONG_KEY_PATTERN } from "../../../../data/songReview.js";
import {
	eyeLabelError,
	serializeEyeLabel,
	type EyeLabel
} from "../../../../data/musiciansEye.js";

// Dev only: reads and writes src/data/musicians-eye/<songKey>.json with
// node:fs. Files are read fresh on every request.
export const prerender = false;

const LABELS_DIR = path.join(process.cwd(), "src/data/musicians-eye");

const labelPath = (songKey: string): string => {
	if (!REVIEW_SONG_KEY_PATTERN.test(songKey)) error(400, "Bad song key");
	return path.join(LABELS_DIR, `${songKey}.json`);
};

// Every label.
export const GET: RequestHandler = async () =>
	json(
		fs.existsSync(LABELS_DIR)
			? fs
					.readdirSync(LABELS_DIR)
					.filter((name) => name.endsWith(".json"))
					.map((name) =>
						JSON.parse(fs.readFileSync(path.join(LABELS_DIR, name), "utf-8"))
					)
			: []
	);

// Saves a label, stamped with the time.
export const POST: RequestHandler = async ({ request }) => {
	const body: unknown = await request.json();
	const problem = eyeLabelError(body);
	if (problem) error(400, problem);
	const label: EyeLabel = {
		...(body as EyeLabel),
		at: new Date().toISOString()
	};
	const filePath = labelPath(label.songKey);
	fs.mkdirSync(LABELS_DIR, { recursive: true });
	fs.writeFileSync(filePath, serializeEyeLabel(label));
	return json(label);
};

// ?song=<key> removes that song's label.
export const DELETE: RequestHandler = async ({ url }) => {
	const filePath = labelPath(url.searchParams.get("song") ?? "");
	if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
	return json({ removed: true });
};
