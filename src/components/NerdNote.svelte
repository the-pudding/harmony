<script>
	// A "🤓 Nerd Note" in the story text: an aside readers can open, in the
	// small text style, its summary the emoji and the question or lead-in. In the copy:
	//   { type: "NerdNote", value: { summary: "Why are they similar?",
	//     content: "<html>" } }
	// content is one string, or a list of { value } paragraphs.
	let { summary, content } = $props();

	let paragraphs = $derived(
		typeof content === "string" ? [content] : content.map((d) => d.value)
	);
</script>

<details class="nerd-note">
	<summary><span aria-hidden="true">🤓</span> {@html summary}</summary>
	{#each paragraphs as paragraph}
		<p>{@html paragraph}</p>
	{/each}
</details>

<style>
	/* like the story text's span.small */
	.nerd-note {
		font-size: var(--12px);
		line-height: 2;
		opacity: 0.75;
		transition: opacity 200ms ease;
	}

	/* opened, it's read in full */
	.nerd-note[open] {
		opacity: 1;
	}

	summary {
		width: fit-content;
		cursor: pointer;
	}

	summary:hover {
		opacity: 0.8;
	}

	p {
		margin: 0.25em 0 0;
	}
</style>
