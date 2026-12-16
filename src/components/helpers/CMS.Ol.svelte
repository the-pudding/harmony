<script lang="ts">
	let { li } = $props();
</script>

<!-- role: Safari drops list semantics from list-style: none lists -->
<ol role="list">
	{#each li as item}
		<li>{@html item}</li>
	{/each}
</ol>
