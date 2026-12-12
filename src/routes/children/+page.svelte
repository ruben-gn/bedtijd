<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>

<main>
	<p><a href={resolve('/')}>← Bedtijd</a></p>
	<h1>Kinderen</h1>
	{#if data.children.length}
		<ul>
			{#each data.children as child (child.id)}
				<li><a href={resolve('/children/[id]', { id: String(child.id) })}>{child.name}</a> <span>{child.age} jaar</span></li>
			{/each}
		</ul>
	{:else}
		<p>Nog geen kinderen.</p>
	{/if}
	<p><a href={resolve('/children/new')}>+ Kind toevoegen</a></p>
</main>

<style>
	main {
		max-width: 40rem;
		margin: 0 auto;
		padding: 2rem 1rem;
	}
	a {
		color: inherit;
	}
	span {
		opacity: 0.6;
	}
</style>
