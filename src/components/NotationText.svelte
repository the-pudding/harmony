<script>
	// A paragraph worded differently for each chord notation. In the copy:
	//   { type: "NotationText", value: { roman: "<html>", nashville: "<html>" } }
	// Both write chords as roman numerals; they're drawn in the chosen notation.
	import { chordify } from "$utils/chordify";
	import { chordNotation } from "$runes/chordNotation.svelte";

	let { roman, nashville } = $props();
</script>

<!-- keyed so the new paragraph's chords are drawn too -->
{#key chordNotation.nashville}
	<p {@attach chordify}>
		{@html chordNotation.nashville ? nashville : roman}
	</p>
{/key}
