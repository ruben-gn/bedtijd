import { error, fail, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { db } from '#lib/server/db.ts';
import { deleteChild, getChild, parseChildForm, updateChild } from '#lib/server/children.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params }) => {
	const child = getChild(db, Number(params.id));
	if (!child) error(404, 'Kind niet gevonden');
	return { child };
};

export const actions: Actions = {
	save: async ({ request, params }) => {
		const r = parseChildForm(await request.formData());
		if (!r.ok) return fail(400, { errors: r.errors, values: r.values });
		if (!updateChild(db, Number(params.id), r.child)) error(404, 'Kind niet gevonden');
		redirect(303, resolve('/children'));
	},
	delete: ({ params }) => {
		deleteChild(db, Number(params.id));
		redirect(303, resolve('/children'));
	}
};
