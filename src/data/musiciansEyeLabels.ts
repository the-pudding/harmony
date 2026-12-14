// Every src/data/musicians-eye/<songKey>.json, loaded at module load (Vite
// glob, so it works in vitest and the vite-node tasks). The
// /demo/musicians-eye page reads them through its API instead, to see what's
// on disk right now.
import type { EyeLabel } from "./musiciansEye.js";

const labelModules = import.meta.glob<EyeLabel>("./musicians-eye/*.json", {
	eager: true,
	import: "default"
});

export const eyeLabels: readonly EyeLabel[] = Object.values(labelModules).sort(
	(a, b) => a.songKey.localeCompare(b.songKey)
);
