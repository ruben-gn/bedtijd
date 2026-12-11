import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	DATA_DIR: {
		description: 'Directory holding the SQLite database and Illustrations.',
		schema: (value) => value || 'data'
	}
});
