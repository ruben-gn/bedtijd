import { fail, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { IMAGE_MODEL, OPENROUTER_API_KEY, TEXT_MODEL } from '$app/env/private';
import { db, illustrationsDir } from '#lib/server/db.ts';
import { ageOn, listChildren } from '#lib/server/children.ts';
import { createStory, parseRequestForm } from '#lib/server/stories.ts';
import { generate } from '#lib/server/generator.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	children: listChildren(db).map((c) => ({ id: c.id, name: c.name, age: ageOn(c.birthDate) }))
});

export const actions: Actions = {
	request: async ({ request }) => {
		const form = await request.formData();
		const r = parseRequestForm(form, listChildren(db));
		if (!r.ok) return fail(400, { error: r.error });
		const id = createStory(db, r.request, TEXT_MODEL);
		void generate(db, id, {
			apiKey: OPENROUTER_API_KEY,
			model: TEXT_MODEL,
			imageModel: IMAGE_MODEL,
			dir: illustrationsDir
		});
		redirect(303, resolve('/stories/[id]', { id: String(id) }));
	}
};
