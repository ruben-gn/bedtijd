import type { Message } from './stories';

/**
 * Streams a chat completion from OpenRouter. Yields text deltas; returns the cost in USD (null if not reported).
 * `fetchFn` is injectable for tests.
 */
export async function* streamChat(
	opts: { apiKey: string; model: string; messages: Message[]; signal?: AbortSignal },
	fetchFn: typeof fetch = fetch
): AsyncGenerator<string, number | null> {
	const res = await fetchFn('https://openrouter.ai/api/v1/chat/completions', {
		method: 'POST',
		headers: { Authorization: `Bearer ${opts.apiKey}`, 'Content-Type': 'application/json' },
		// max_tokens bounds the credit OpenRouter reserves per request: Dutch runs ~3 tokens a word with the
		// format, so a long Story plus summary and Cast is ~5000. Low effort: Opus 5.5 can't turn reasoning
		// off, but at low it skips it (half the cost, text ~10 s sooner, prose judged equal).
		body: JSON.stringify({
			model: opts.model,
			messages: opts.messages,
			max_tokens: 6000,
			reasoning: { effort: 'low' },
			stream: true,
			usage: { include: true }
		}),
		signal: opts.signal
	});
	if (!res.ok || !res.body) {
		const text = await res.text().catch(() => '');
		throw new Error(`OpenRouter ${res.status}: ${errorMessage(text) ?? text.slice(0, 200)}`);
	}

	let cost: number | null = null;
	let buf = '';
	const decoder = new TextDecoder();
	for await (const bytes of res.body as AsyncIterable<Uint8Array>) {
		buf += decoder.decode(bytes, { stream: true });
		let nl;
		while ((nl = buf.indexOf('\n')) !== -1) {
			const line = buf.slice(0, nl).trim();
			buf = buf.slice(nl + 1);
			if (!line.startsWith('data:')) continue; // blank lines and ": OPENROUTER PROCESSING" comments
			const data = line.slice(5).trim();
			if (data === '[DONE]') return cost;
			const chunk = JSON.parse(data);
			if (chunk.error) throw new Error(`OpenRouter: ${chunk.error.message ?? 'onbekende fout'}`);
			const text = chunk.choices?.[0]?.delta?.content;
			if (text) yield text;
			if (typeof chunk.usage?.cost === 'number') cost = chunk.usage.cost;
		}
	}
	return cost;
}

function errorMessage(body: string): string | undefined {
	try {
		return JSON.parse(body).error?.message;
	} catch {
		return undefined;
	}
}
