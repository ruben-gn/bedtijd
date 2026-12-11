<script lang="ts">
	type Props = {
		values?: Partial<Record<'name' | 'birthDate' | 'likes' | 'avoid', string>>;
		errors?: Partial<Record<'name' | 'birthDate', string>>;
		submit: string;
	};
	let { values = {}, errors = {}, submit }: Props = $props();
</script>

<form method="POST" action="?/save">
	<label>
		Naam
		<input name="name" value={values.name ?? ''} required autocomplete="off" />
		{#if errors.name}<span class="error">{errors.name}</span>{/if}
	</label>
	<label>
		Geboortedatum
		<input name="birthDate" type="date" value={values.birthDate ?? ''} required />
		{#if errors.birthDate}<span class="error">{errors.birthDate}</span>{/if}
	</label>
	<label>
		Vindt leuk
		<textarea name="likes" rows="3" placeholder="dinosaurussen, de zee, oma's kat Pip">{values.likes ?? ''}</textarea>
	</label>
	<label>
		Liever niet
		<textarea name="avoid" rows="3" placeholder="spinnen, onweer">{values.avoid ?? ''}</textarea>
	</label>
	<button>{submit}</button>
</form>

<style>
	form {
		display: grid;
		gap: 1rem;
	}
	label {
		display: grid;
		gap: 0.25rem;
	}
	input,
	textarea,
	button {
		font: inherit;
		color: inherit;
		background: #1f2740;
		border: 1px solid #39425f;
		border-radius: 0.5rem;
		padding: 0.5rem 0.75rem;
	}
	button {
		justify-self: start;
		cursor: pointer;
	}
	.error {
		color: #f0a08a;
		font-size: 0.9em;
	}
</style>
