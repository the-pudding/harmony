// Stops a build that has audio or video off the loudness target (runs as
// npm's prebuild). Needs ffmpeg only for files added or changed since they
// were last measured.
import { TARGET_LUFS } from "./loudness.js";
import { checkMedia } from "./media.js";

const main = async () => {
	const { offTarget, unmeasured } = await checkMedia({ record: true });
	if (unmeasured.length > 0) {
		console.error(
			`Can't check the loudness of ${unmeasured.length} new or changed files without ffmpeg:`
		);
		for (const file of unmeasured) console.error(`  static/assets/${file}`);
		console.error("\nInstall it, then fix any that are off:");
		console.error("  brew install ffmpeg && npm run clean-mp3");
	}
	if (offTarget.length > 0) {
		console.error(`Not at ${TARGET_LUFS} LUFS:`);
		for (const { path, level } of offTarget) {
			console.error(`  static/assets/${path} (${level})`);
		}
		console.error("\nFix them, then commit what changes:");
		console.error("  npm run clean-mp3");
	}
	if (unmeasured.length + offTarget.length > 0) process.exitCode = 1;
};

main();
