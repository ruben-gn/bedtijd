/**
 * Parses the text model's marked-up output (docs/adr/0004-story-output-format.md).
 * Works on partial output too: call it on everything received so far.
 */
export type ParsedStory = {
	title: string;
	/** Body text, scene markers kept. */
	body: string;
	summary: string;
	cast: string;
};

export function parseStory(raw: string): ParsedStory {
	const text = raw.replace(/\r\n/g, '\n').trimStart();
	const nl = text.indexOf('\n');
	const firstLine = nl === -1 ? '' : text.slice(0, nl);
	const title = firstLine.replace(/^TITEL:\s*/i, '').trim();
	const rest = nl === -1 ? '' : text.slice(nl + 1);

	const sep = rest.search(/^===\s*$/m);
	const body = (sep === -1 ? rest : rest.slice(0, sep)).trim();
	const tail = sep === -1 ? '' : rest.slice(sep).replace(/^===\s*/, '');

	const summary = tail.match(/^SAMENVATTING:\s*(.*)$/im)?.[1].trim() ?? '';
	const castAt = tail.search(/^CAST:/im);
	const cast =
		castAt === -1
			? ''
			: tail
					.slice(castAt)
					.replace(/^CAST:\s*/i, '')
					.trim();
	return { title, body, summary, cast };
}

/** Body as readable paragraphs: scene markers and any half-received marker or separator removed. */
export function paragraphs(body: string): string[] {
	let text = body.replace(/\[\[SCENE:[^\]]*\]\]/gi, '');
	const open = text.lastIndexOf('[[');
	if (open !== -1 && !text.slice(open).includes(']]')) text = text.slice(0, open);
	text = text.replace(/\[$/, '').replace(/\n=*$/, '');
	return text
		.split(/\n\s*\n/)
		.map((p) => p.trim())
		.filter(Boolean);
}
