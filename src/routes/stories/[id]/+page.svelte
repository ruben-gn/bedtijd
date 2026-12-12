<script lang="ts">
	import { resolve } from '$app/paths';
	import { paragraphs, parseStory } from '#lib/storyText.ts';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();

	// Reset from data on every load (also after regenerate redirects back here); the stream overwrites them.
	let raw = $derived(data.story.raw);
	let status = $derived<string>(data.story.status);
	let error = $derived(data.story.error);
	const story = $derived(parseStory(raw));

	$effect(() => {
		if (data.story.status !== 'generating') return;
		const es = new EventSource(resolve('/stories/[id]/stream', { id: String(data.story.id) }));
		es.onmessage = (m) => {
			const e = JSON.parse(m.data);
			if (e.type === 'init') raw = e.raw;
			else if (e.type === 'delta') raw += e.text;
			else if (e.type === 'end') {
				status = e.status;
				error = e.error;
				es.close();
			}
		};
		// EventSource reconnects by itself (e.g. after the phone wakes); 'init' then resends all text.
		return () => es.close();
	});
</script>

<main>
	<p><a href={resolve('/')}>← Bedtijd</a></p>
	<p class="muted">Voor {data.children.join(' en ') || '—'} · leesleeftijd {data.story.readingAge}</p>
	<h1>{story.title || 'Verhaal wordt geschreven…'}</h1>

	{#each paragraphs(story.body) as p}
		<p>{p}</p>
	{/each}

	{#if status === 'generating'}
		<p class="muted">✎ …</p>
	{:else if status === 'failed'}
		<p class="error">Er ging iets mis: {error}</p>
		<div class="buttons">
			<form method="POST" action="?/regenerate"><button>Probeer opnieuw</button></form>
			{@render remove()}
		</div>
	{:else}
		<p class="end">✦</p>
		<div class="buttons">
			<form method="POST" action="?/favourite">
				<button>{data.story.favourite ? '★' : '☆'} Favoriet</button>
			</form>
			<form method="POST" action="?/regenerate"><button>Nieuwe versie</button></form>
			{@render remove()}
		</div>
	{/if}
</main>

{#snippet remove()}
	<form method="POST" action="?/delete" onsubmit={(e) => confirm('Verhaal verwijderen?') || e.preventDefault()}>
		<button>Verwijderen</button>
	</form>
{/snippet}

<style>
	main {
		max-width: 36rem;
		margin: 0 auto;
		padding: 2rem 1.25rem 4rem;
		font-size: 1.25rem;
		line-height: 1.7;
	}
	a {
		color: inherit;
	}
	h1 {
		line-height: 1.15;
	}
	.muted {
		color: #9aa3bd;
		font-size: 1rem;
	}
	.end {
		text-align: center;
		color: #9aa3bd;
	}
	.error {
		color: #f0a08a;
	}
	.buttons {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
	}
	button {
		font: inherit;
		font-size: 1rem;
		color: inherit;
		background: #1f2740;
		border: 1px solid #39425f;
		border-radius: 0.5rem;
		padding: 0.5rem 0.75rem;
		cursor: pointer;
	}
</style>
