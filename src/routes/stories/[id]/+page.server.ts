import { error, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { OPENROUTER_API_KEY, TEXT_MODEL } from '$app/env/private';
import { db } from '#lib/server/db.ts';
import { getStory, resetStory, storyChildren } from '#lib/server/stories.ts';
import { generate } from '#lib/server/generator.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params }) => {
	const story = getStory(db, Number(params.id));
	if (!story) error(404, 'Verhaal niet gevonden');
	const { id, status, raw, error: err, length, readingAge } = story;
	return {
		story: { id, status, raw, error: err, length, readingAge },
		children: storyChildren(db, id).map((c) => c.name)
	};
};

export const actions: Actions = {
	regenerate: ({ params }) => {
		const story = getStory(db, Number(params.id));
		if (!story) error(404, 'Verhaal niet gevonden');
		if (story.status !== 'generating') {
			resetStory(db, story.id, TEXT_MODEL);
			void generate(db, story.id, { apiKey: OPENROUTER_API_KEY, model: TEXT_MODEL });
		}
		redirect(303, resolve('/stories/[id]', { id: String(story.id) }));
	}
};
