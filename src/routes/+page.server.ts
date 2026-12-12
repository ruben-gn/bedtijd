import { db } from '#lib/server/db.ts';
import { listStories } from '#lib/server/stories.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	const favouritesOnly = url.searchParams.has('favoriet');
	return { favouritesOnly, stories: listStories(db, { favouritesOnly }) };
};
