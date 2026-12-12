import { error } from '@sveltejs/kit';
import { db } from '#lib/server/db.ts';
import { getStory } from '#lib/server/stories.ts';
import { listIllustrations } from '#lib/server/illustrations.ts';
import { subscribe, type StreamEvent } from '#lib/server/generator.ts';
import type { RequestHandler } from './$types';

/** SSE: an 'init' event with all text and Illustrations so far, then events until 'close' (docs/adr/0003). */
export const GET: RequestHandler = ({ params }) => {
	const id = Number(params.id);
	if (!getStory(db, id)) error(404, 'Verhaal niet gevonden');
	let stop = () => {};
	const enc = new TextEncoder();
	const body = new ReadableStream<Uint8Array>({
		start(controller) {
			const send = (e: object) => controller.enqueue(enc.encode(`data: ${JSON.stringify(e)}\n\n`));
			const sub = subscribe(id, (e: StreamEvent) => {
				send(e);
				if (e.type === 'close') {
					stop();
					controller.close();
				}
			});
			if (sub) {
				stop = sub.stop;
				send({ type: 'init', raw: sub.raw, illustrations: listIllustrations(db, id) });
				if (sub.end) send(sub.end);
			} else {
				// Not generating here (finished, failed, or interrupted): send the stored state and close.
				const s = getStory(db, id)!;
				send({ type: 'init', raw: s.raw, illustrations: listIllustrations(db, id) });
				send({ type: 'end', status: s.status === 'done' ? 'done' : 'failed', error: s.error });
				send({ type: 'close' });
				controller.close();
			}
		},
		cancel() {
			stop();
		}
	});
	return new Response(body, {
		headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' }
	});
};
