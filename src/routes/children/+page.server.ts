import { db } from '#lib/server/db.ts';
import { ageOn, listChildren } from '#lib/server/children.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	children: listChildren(db).map((c) => ({ ...c, age: ageOn(c.birthDate) }))
});
