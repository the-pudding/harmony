// Each decade's signature progression, as section 4 features them: one per
// decade signature chart in src/data/charts ({decade}_{slug}_by_year.csv),
// newest first. Shared by Signatures.svelte and the map, which scales its
// progression-over-time chart to fit all of them.
import progressionsData from "$data/charts/top-progressions.csv";
import {
	clusterSlug,
	isDecadeByYearFile,
	keyFromByYearFile,
	slugFromByYearFile
} from "$utils/clusterChartFile";

export type SignatureProgression = {
	// The decade label, e.g. "1990s" or "1950s-60s".
	label: string;
	name: string;
	chords: string[];
	scale: string;
};

const files = Object.keys(import.meta.glob("$data/charts/*_by_year.csv"));

const toSignature = (label: string, filePath: string): SignatureProgression => {
	const slug = slugFromByYearFile(filePath);
	const progression = (
		progressionsData as {
			name: string;
			chordProgression: string;
			scale: string;
		}[]
	).find((d) => clusterSlug(d.name) === slug);
	return {
		label,
		name: progression?.name ?? slug,
		chords: progression?.chordProgression.split("-") ?? [],
		scale: progression?.scale ?? "major"
	};
};

export const signatureProgressions: readonly SignatureProgression[] = files
	.filter(isDecadeByYearFile)
	.map((filePath) => toSignature(keyFromByYearFile(filePath), filePath))
	.sort((a, b) => b.label.localeCompare(a.label));

export const signatureProgressionNames: readonly string[] =
	signatureProgressions.map(({ name }) => name);
