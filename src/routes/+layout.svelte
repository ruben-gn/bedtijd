<script lang="ts">
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>Bedtijd</title>
</svelte:head>

{@render children()}

<style>
	:global(body) {
		margin: 0;
		background: #141a2b;
		color: #ece6da;
		font: 18px/1.6 system-ui, sans-serif;
	}
</style>
