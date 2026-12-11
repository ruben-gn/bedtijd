import { json } from '@sveltejs/kit';
import { db } from '#lib/server/db.ts';

export function GET() {
	return json({ ok: true, schema: db.pragma('user_version', { simple: true }) });
}
