import { error, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { OPENROUTER_API_KEY, TEXT_MODEL } from '$app/env/private';
import { db } from '#lib/server/db.ts';
import { deleteStory, getStory, resetStory, setFavourite, storyChildren } from '#lib/server/stories.ts';
import { generate } from '#lib/server/generator.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params }) => {
	const story = getStory(db, Number(params.id));
	if (!story) error(404, 'Verhaal niet gevonden');
	const { id, status, raw, error: err, length, readingAge, favourite } = story;
	return {
		story: { id, status, raw, error: err, length, readingAge, favourite },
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
	},
	favourite: ({ params }) => {
		const story = getStory(db, Number(params.id));
		if (!story) error(404, 'Verhaal niet gevonden');
		if (story.status === 'done') setFavourite(db, story.id, !story.favourite);
		redirect(303, resolve('/stories/[id]', { id: String(story.id) }));
	},
	delete: ({ params }) => {
		const story = getStory(db, Number(params.id));
		if (!story) error(404, 'Verhaal niet gevonden');
		if (story.status === 'generating') redirect(303, resolve('/stories/[id]', { id: String(story.id) }));
		deleteStory(db, story.id);
		redirect(303, resolve('/'));
	}
};
