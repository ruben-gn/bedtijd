<script lang="ts">
	import ChildForm from '#lib/components/ChildForm.svelte';
	import type { PageProps } from './$types';
	let { form }: PageProps = $props();
</script>

<main>
	<p><a href="/children">← Kinderen</a></p>
	<h1>Kind toevoegen</h1>
	<ChildForm values={form?.values} errors={form?.errors} submit="Opslaan" />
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
</style>
