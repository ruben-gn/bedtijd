import { error, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { IMAGE_MODEL, OPENROUTER_API_KEY, TEXT_MODEL } from '$app/env/private';
import { db, illustrationsDir } from '#lib/server/db.ts';
import { deleteStory, getStory, resetStory, setFavourite, storyChildren } from '#lib/server/stories.ts';
import { listIllustrations, removeIllustrations } from '#lib/server/illustrations.ts';
import { generate, illustrateStory } from '#lib/server/generator.ts';
import type { Actions, PageServerLoad } from './$types';

const opts = { apiKey: OPENROUTER_API_KEY, model: TEXT_MODEL, imageModel: IMAGE_MODEL, dir: illustrationsDir };
const illustrating = (id: number) => listIllustrations(db, id).some((i) => i.status === 'generating');

export const load: PageServerLoad = ({ params }) => {
	const story = getStory(db, Number(params.id));
	if (!story) error(404, 'Verhaal niet gevonden');
	const { id, status, raw, error: err, length, readingAge, favourite, cost } = story;
	return {
		story: { id, status, raw, error: err, length, readingAge, favourite, cost },
		illustrations: listIllustrations(db, id),
		children: storyChildren(db, id).map((c) => c.name)
	};
};

export const actions: Actions = {
	regenerate: ({ params }) => {
		const story = getStory(db, Number(params.id));
		if (!story) error(404, 'Verhaal niet gevonden');
		if (story.status !== 'generating' && !illustrating(story.id)) {
			removeIllustrations(db, illustrationsDir, story.id);
			resetStory(db, story.id, TEXT_MODEL);
			void generate(db, story.id, opts);
		}
		redirect(303, resolve('/stories/[id]', { id: String(story.id) }));
	},
	illustrate: ({ params }) => {
		const story = getStory(db, Number(params.id));
		if (!story) error(404, 'Verhaal niet gevonden');
		void illustrateStory(db, story.id, opts);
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
		removeIllustrations(db, illustrationsDir, story.id);
		deleteStory(db, story.id);
		redirect(303, resolve('/'));
	}
};
