// `npm run eye:eval` measures the matcher against the Musician's Eye labels
// (src/data/musicians-eye/) and writes plans/musicians-eye-report.md.
// `npm run eye:ratchet` also rewrites src/data/musicians-eye-passing.json,
// the list of songs the matcher gets right; a test fails when one of them
// stops passing. Exits non-zero when a song on that list regressed.
import fs from "fs";
import path from "path";
import { eyeLabels } from "../src/data/musiciansEyeLabels.js";
import {
	evaluateEyeLabels,
	eyeReportMarkdown,
	labelledSongs,
	passingSongKeys
} from "../src/data/musiciansEyeEval.js";

const ROOT = process.cwd();
const SONGS_PATH = path.join(ROOT, "static/data/songs.json");
const PASSING_PATH = path.join(ROOT, "src/data/musicians-eye-passing.json");
const REPORT_PATH = path.join(ROOT, "plans/musicians-eye-report.md");
const ratchet = process.argv.includes("--ratchet");

const previouslyPassing: string[] = JSON.parse(
	fs.readFileSync(PASSING_PATH, "utf8")
);
const songs = labelledSongs(
	JSON.parse(fs.readFileSync(SONGS_PATH, "utf8")),
	eyeLabels
);
const results = evaluateEyeLabels(eyeLabels, songs);

fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });
fs.writeFileSync(
	REPORT_PATH,
	eyeReportMarkdown(results, previouslyPassing, eyeLabels)
);

const count = (status: string) =>
	results.filter((result) => result.status === status).length;
const regressed = results.filter(
	(result) =>
		result.status === "fail" && previouslyPassing.includes(result.label.songKey)
);
console.log(
	`${results.length} labelled songs: ${count("pass")} pass, ${count("fail")} fail, ${count("stale")} stale. ${regressed.length} regressed.`
);
for (const result of regressed)
	console.log(`  regressed: ${result.label.songKey}`);
console.log(`Report: ${path.relative(ROOT, REPORT_PATH)}`);

if (ratchet) {
	// Stale labels keep their place: they can't be judged either way.
	const stale = results
		.filter((result) => result.status === "stale")
		.map((result) => result.label.songKey)
		.filter((songKey) => previouslyPassing.includes(songKey));
	const passing = [...new Set([...passingSongKeys(results), ...stale])].sort();
	fs.writeFileSync(PASSING_PATH, JSON.stringify(passing, null, "\t") + "\n");
	console.log(`Passing list: ${passing.length} songs.`);
} else if (regressed.length > 0) {
	process.exitCode = 1;
}
