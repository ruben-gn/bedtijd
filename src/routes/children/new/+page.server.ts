import { fail, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { db } from '#lib/server/db.ts';
import { createChild, parseChildForm } from '#lib/server/children.ts';
import type { Actions } from './$types';

export const actions: Actions = {
	save: async ({ request }) => {
		const r = parseChildForm(await request.formData());
		if (!r.ok) return fail(400, { errors: r.errors, values: r.values });
		createChild(db, r.child);
		redirect(303, resolve('/children'));
	}
};
