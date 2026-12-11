<script lang="ts">
	import { resolve } from '$app/paths';
</script>

<main>
	<h1>Bedtijd</h1>
	<p><a href={resolve('/stories/new')}>Nieuw verhaal</a></p>
	<p><a href={resolve('/children')}>Kinderen</a></p>
</main>

<style>
	main {
		max-width: 40rem;
		margin: 0 auto;
		padding: 2rem 1rem;
	}
</style>
