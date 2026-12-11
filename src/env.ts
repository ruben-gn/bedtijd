import { defineEnvVars } from '@sveltejs/kit/env';

const required = (name: string) => (value: string | undefined) => {
	if (!value) throw new Error(`${name} must be set`);
	return value;
};

export const variables = defineEnvVars({
	DATA_DIR: {
		description: 'Directory holding the SQLite database and Illustrations.',
		schema: (value) => value || 'data'
	},
	OPENROUTER_API_KEY: {
		description: 'OpenRouter API key (account enforces zero data retention).',
		schema: required('OPENROUTER_API_KEY')
	},
	TEXT_MODEL: {
		description: 'OpenRouter model id for Story text, e.g. anthropic/claude-opus-5.5.',
		schema: required('TEXT_MODEL')
	}
});
