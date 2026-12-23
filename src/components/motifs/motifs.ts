import { MediaQuery } from "svelte/reactivity";

export const MOTIF_NAMES = [
	"progression",
	"progression-names",
	"loop",
	"timeline"
] as const;
export type MotifName = (typeof MOTIF_NAMES)[number];

export const isMotifName = (name: string): name is MotifName =>
	(MOTIF_NAMES as readonly string[]).includes(name);

// In copy.ts, a motif is written <span class=motif>loop</span>.
// "progression" and "progression-names" both draw the C G Am F lead sheet.
export const MOTIF_SPAN_RE =
	/<span class=["']?motif["']?>\s*([\w-]+)\s*<\/span>/g;

export const reducedMotion = new MediaQuery("(prefers-reduced-motion: reduce)");
