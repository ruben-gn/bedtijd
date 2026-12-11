<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();

	// Mirrors readingAge() in #lib/server/stories.ts; shown as the placeholder, used when the field is left empty.
	// svelte-ignore state_referenced_locally
	let selected = $state(data.children.map((c) => c.id));
	const suggested = $derived.by(() => {
		const ages = data.children.filter((c) => selected.includes(c.id)).map((c) => c.age);
		if (!ages.length) return '';
		const mean = ages.reduce((a, b) => a + b, 0) / ages.length;
		return String(Math.floor((Math.min(...ages) + mean) / 2) + 1);
	});
</script>

<main>
	<p><a href={resolve('/')}>← Bedtijd</a></p>
	<h1>Nieuw verhaal</h1>

	{#if !data.children.length}
		<p>Voeg eerst een <a href={resolve('/children/new')}>kind</a> toe.</p>
	{:else}
		<form method="POST" action="?/request">
			<fieldset>
				<legend>Voor wie?</legend>
				{#each data.children as c (c.id)}
					<label class="check">
						<input type="checkbox" name="child" value={c.id} bind:group={selected} />
						{c.name} <span class="muted">({c.age})</span>
					</label>
				{/each}
			</fieldset>

			<fieldset>
				<legend>Lengte</legend>
				<label class="check"><input type="radio" name="length" value="short" /> Kort <span class="muted">(± 3 min)</span></label>
				<label class="check"><input type="radio" name="length" value="medium" checked /> Middel <span class="muted">(± 7 min)</span></label>
				<label class="check"><input type="radio" name="length" value="long" /> Lang <span class="muted">(± 12 min)</span></label>
			</fieldset>

			<label>
				Leesleeftijd
				<input name="readingAge" type="number" min="2" max="12" placeholder={suggested} />
			</label>

			<label>
				Wens <span class="muted">(optioneel)</span>
				<textarea name="wish" rows="3" placeholder="iets met een vuurtoren"></textarea>
			</label>

			{#if form?.error}<p class="error">{form.error}</p>{/if}
			<button>Schrijf verhaal</button>
		</form>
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
	form {
		display: grid;
		gap: 1rem;
	}
	fieldset {
		border: 1px solid #39425f;
		border-radius: 0.5rem;
		display: grid;
		gap: 0.25rem;
	}
	label {
		display: grid;
		gap: 0.25rem;
	}
	label.check {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 44px;
	}
	input[type='number'],
	textarea,
	button {
		font: inherit;
		color: inherit;
		background: #1f2740;
		border: 1px solid #39425f;
		border-radius: 0.5rem;
		padding: 0.5rem 0.75rem;
	}
	input[type='number'] {
		width: 6rem;
	}
	input[type='checkbox'],
	input[type='radio'] {
		width: 1.2rem;
		height: 1.2rem;
	}
	button {
		justify-self: start;
		cursor: pointer;
	}
	.muted {
		color: #9aa3bd;
	}
	.error {
		color: #f0a08a;
	}
</style>
