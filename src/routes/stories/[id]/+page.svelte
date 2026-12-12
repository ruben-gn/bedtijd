<script lang="ts">
	import { resolve } from '$app/paths';
	import { blocks, parseStory, scenes } from '#lib/storyText.ts';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();

	// Reset from data on every load (also after regenerate redirects back here); the stream overwrites them.
	let raw = $derived(data.story.raw);
	let status = $derived<string>(data.story.status);
	let error = $derived(data.story.error);
	let illustrations = $derived(data.illustrations);
	const story = $derived(parseStory(raw));
	const illustrating = $derived(illustrations.some((i) => i.status === 'generating'));
	const missing = $derived(scenes(story.body).length > illustrations.filter((i) => i.status === 'done').length);
	const cost = $derived(
		(data.story.cost ?? 0) + illustrations.reduce((sum, i) => sum + (i.status === 'done' ? (i.cost ?? 0) : 0), 0)
	);

	$effect(() => {
		if (data.story.status !== 'generating' && !data.illustrations.some((i) => i.status === 'generating')) return;
		const es = new EventSource(resolve('/stories/[id]/stream', { id: String(data.story.id) }));
		es.onmessage = (m) => {
			const e = JSON.parse(m.data);
			if (e.type === 'init') {
				raw = e.raw;
				illustrations = e.illustrations;
			} else if (e.type === 'delta') raw += e.text;
			else if (e.type === 'end') {
				status = e.status;
				error = e.error;
			} else if (e.type === 'illustration')
				illustrations = [...illustrations.filter((i) => i.position !== e.illustration.position), e.illustration];
			else if (e.type === 'close') es.close();
		};
		// EventSource reconnects by itself (e.g. after the phone wakes); 'init' then resends all text.
		return () => es.close();
	});
</script>

<main>
	<p><a href={resolve('/')}>← Bedtijd</a></p>
	<p class="muted">Voor {data.children.join(' en ') || '—'} · leesleeftijd {data.story.readingAge}</p>
	<h1>{story.title || 'Verhaal wordt geschreven…'}</h1>

	{#each blocks(story.body) as b}
		{#if typeof b === 'string'}
			<p>{b}</p>
		{:else}
			{@const ill = illustrations.find((i) => i.position === b)}
			{#if ill?.status === 'done'}
				<img
					src={resolve('/stories/[id]/illustrations/[illustration]', {
						id: String(data.story.id),
						illustration: String(ill.id)
					})}
					alt=""
				/>
			{:else if ill?.status === 'generating' || (!ill && status === 'generating')}
				<!-- Illustrations start once the text is done; hold their place while it streams. -->
				<div class="placeholder"></div>
			{/if}
		{/if}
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
			{#if !illustrating}
				{#if missing}
					<form method="POST" action="?/illustrate"><button>Illustraties maken</button></form>
				{/if}
				<form method="POST" action="?/regenerate"><button>Nieuwe versie</button></form>
			{/if}
			{@render remove()}
		</div>
		<p class="muted">Kosten: ${cost.toFixed(3)}</p>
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
	img,
	.placeholder {
		display: block;
		width: 100%;
		aspect-ratio: 3 / 2;
		border-radius: 0.5rem;
		margin: 1.5rem 0;
	}
	.placeholder {
		background: #1a2238;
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
