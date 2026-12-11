<script lang="ts">
	import { resolve } from '$app/paths';
	import ChildForm from '#lib/components/ChildForm.svelte';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<main>
	<p><a href={resolve('/children')}>← Kinderen</a></p>
	<h1>{data.child.name}</h1>
	<ChildForm values={form?.values ?? data.child} errors={form?.errors} submit="Opslaan" />
	<form
		method="POST"
		action="?/delete"
		onsubmit={(e) => {
			if (!confirm(`${data.child.name} verwijderen? Verhalen blijven bewaard.`)) e.preventDefault();
		}}
	>
		<button class="danger">Verwijderen</button>
	</form>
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
	.danger {
		margin-top: 2rem;
		font: inherit;
		color: #f0a08a;
		background: none;
		border: 1px solid #f0a08a;
		border-radius: 0.5rem;
		padding: 0.5rem 0.75rem;
		cursor: pointer;
	}
</style>
