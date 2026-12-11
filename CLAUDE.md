# Bedtijd: working agreement

Personalised Dutch bedtime stories for one household. Read [`GLOSSARY.md`](GLOSSARY.md) and [`docs/adr/`](docs/adr/) before changing behaviour: they are the source of truth for language and for decisions already made.

## How we work

- **Collaborate, don't run off.** Investigate, then come back with findings and 2–3 options with a recommendation. The human decides; check in at each decision point and after each build step.
- **Grill before building.** For a new build step, map the open decisions as a tree and ask them in rounds: number each question, give a recommended answer, and word it so "yes" accepts the recommendation. Only ask questions whose prerequisites are settled. Look up facts yourself (code, APIs, prices); put only decisions to the human. Don't build until the frontier is empty and the human confirms.
- **Keep the domain model current.** When a term is settled, update `GLOSSARY.md` right away: domain language only, no implementation details. Write an ADR only when a decision is hard to reverse, surprising without context, *and* the result of a real trade-off. Everything else goes in a code comment, or nowhere.
- **Evidence over opinion.** For model or prompt choices, run the real comparison (same prompt, several options) and show the outputs side by side, with cost and latency.
- **Define done before starting.** Turn each step into verifiable goals: unit tests for the logic, then a real end-to-end run. Report results faithfully, including failures.
- **Simplicity and surgical changes.** Write the minimum code that solves the problem. Don't add features, abstractions or configurability nobody asked for. Every changed line should trace back to the request.

## Commands

```sh
npm run dev     # http://localhost:5173/bedtijd (needs .env: OPENROUTER_API_KEY, TEXT_MODEL)
npm test        # vitest, src/**/*.spec.ts
npm run check   # svelte-check; keep it at 0 errors and 0 warnings
```

## Code conventions

- Server logic lives in `src/lib/server/*.ts` as plain functions that take `db` as their first argument, so tests can pass an in-memory database. Routes stay thin.
- Imports use the `#lib/...` alias with a `.ts` extension.
- Schema changes go in a new numbered file under `src/lib/server/migrations/`; the applied version is tracked in `PRAGMA user_version`. Never edit an applied migration.
- Forms are plain SvelteKit form actions that work without JavaScript. Validation is hand-written, with errors in Dutch.
- All UI text is Dutch. Styling is plain CSS in component `<style>` blocks, using the dark palette from `src/routes/+layout.svelte`.
- The app lives under `/bedtijd`: build every internal URL with `resolve()` from `$app/paths`, never a bare `/path`.
- Svelte 5 runes. For local state that has to reset when `data` changes, use a writable `$derived`.

## Gotchas

- `cast` is an SQLite keyword: the column is `cast_list`.
- adapter-node defaults to `https` when `ORIGIN` is unset, so form posts over plain http get a 403. Set `ORIGIN` wherever the app runs.
- The build validates env vars too: the Dockerfile passes placeholder values to `npm run build`.
- Opus 5.5 on OpenRouter can't turn reasoning off. At default effort it spends about 1,200 tokens reasoning, which count against `max_tokens`; we use effort `low`, where it skips reasoning. Dutch runs about 3 tokens a word with the output format. See `src/lib/server/openrouter.ts`.
- Never commit `.env` or `data/`.
