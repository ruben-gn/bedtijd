import { error } from '@sveltejs/kit';
import { readFileSync } from 'node:fs';
import { db, illustrationsDir } from '#lib/server/db.ts';
import { illustrationFile, listIllustrations } from '#lib/server/illustrations.ts';
import type { RequestHandler } from './$types';

/** An Illustration's ids are never reused, so its image never changes. */
export const GET: RequestHandler = ({ params }) => {
	const storyId = Number(params.id);
	const id = Number(params.illustration);
	if (!listIllustrations(db, storyId).some((i) => i.id === id && i.status === 'done'))
		error(404, 'Illustratie niet gevonden');
	return new Response(readFileSync(illustrationFile(illustrationsDir, storyId, id)), {
		headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=31536000, immutable' }
	});
};
