<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();

	// created_at is UTC; show the household's calendar day, with the year only when it isn't this one.
	const tz = 'Europe/Amsterdam';
	const thisYear = new Date().toLocaleDateString('nl-NL', { timeZone: tz, year: 'numeric' });
	function date(createdAt: string): string {
		const d = new Date(createdAt.replace(' ', 'T') + 'Z');
		const year = d.toLocaleDateString('nl-NL', { timeZone: tz, year: 'numeric' });
		return d.toLocaleDateString('nl-NL', {
			timeZone: tz,
			day: 'numeric',
			month: 'long',
			...(year === thisYear ? {} : { year: 'numeric' })
		});
	}
</script>

<main>
	<h1>Bedtijd</h1>
	<p class="actions">
		<a href={resolve('/stories/new')}>Nieuw verhaal</a>
		<a href={resolve('/children')}>Kinderen</a>
	</p>

	<h2>Verhalen</h2>
	<p>
		{#if data.favouritesOnly}
			<a href={resolve('/')}>Alle verhalen</a>
		{:else}
			<a href={`${resolve('/')}?favoriet`}>Alleen favorieten</a>
		{/if}
	</p>

	{#if data.stories.length === 0}
		<p class="muted">{data.favouritesOnly ? 'Nog geen favorieten.' : 'Nog geen verhalen.'}</p>
	{:else}
		<ul>
			{#each data.stories as s (s.id)}
				<li>
					<a href={resolve('/stories/[id]', { id: String(s.id) })}>
						{#if s.favourite}<span class="star">★</span>{/if}
						{s.title || 'Zonder titel'}
					</a>
					<span class="muted">
						{date(s.createdAt)}{#if s.children.length}&nbsp;· {s.children.join(' en ')}{/if}
						{#if s.status === 'generating'}&nbsp;· bezig…{:else if s.status === 'failed'}&nbsp;· <span class="error">mislukt</span>{/if}
					</span>
				</li>
			{/each}
		</ul>
	{/if}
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
	.actions {
		display: flex;
		gap: 1.5rem;
	}
	ul {
		list-style: none;
		padding: 0;
	}
	li {
		padding: 0.6rem 0;
		border-bottom: 1px solid #2a3350;
	}
	li a {
		display: block;
		text-decoration: none;
		font-size: 1.1rem;
	}
	.muted {
		color: #9aa3bd;
		font-size: 0.9rem;
	}
	.star {
		color: #f0c674;
	}
	.error {
		color: #f0a08a;
	}
</style>
