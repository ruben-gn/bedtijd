# Bedtijd

Personalised Dutch bedtime stories for one household. The parent picks which children are listening, a length and an optional wish; a language model writes a calm story tailored to their ages, likes and things to avoid, and the parent reads it aloud from a dark, large-type reader.

Status: the MVP is done: Children, Story Requests, streaming generation, the Library with Favourites, and up to three Illustrations per Story.

## Written by AI, directed by a human

**All of the code, tests and documentation in this repository were written by an AI coding agent ([Claude Code](https://claude.com/claude-code)).** I did not write the code by hand, and I have not reviewed it line by line. My part was product direction: deciding what to build, choosing between the options the agent laid out, judging the output (including the Dutch prose itself), and testing the running app.

So read this repository as an example of how I work *with* an agent, not as a sample of hand-written code. The interesting parts are the decision trail and the process:

- **Grilling before building.** Each build step started with a structured interview: the agent mapped the open decisions as a tree, asked them in rounds with a recommended answer for each, and looked up facts itself instead of asking me. Nothing was built until the open questions were settled. The result is the running decision record in [`docs/process/mvp-design.md`](docs/process/mvp-design.md), amended after each round.
- **Decisions written down as they land.** Domain terms go in [`GLOSSARY.md`](GLOSSARY.md); decisions that are hard to reverse, surprising and the result of a real trade-off go in [`docs/adr/`](docs/adr/). Smaller choices live in code comments.
- **Evidence over opinion.** The text model was picked by generating the same story with six models and reading them side by side; the reasoning setting by comparing cost, latency and prose at different efforts. The unedited outputs, costs and verdicts are in [`docs/process/model-comparison/`](docs/process/model-comparison/).
- **Small steps with explicit success criteria.** Each step had a definition of done (unit tests, plus a real end-to-end run against the deployed app) and a check-in before the next one.

The working instructions the agent follows are in [`CLAUDE.md`](CLAUDE.md).

### One step, start to finish

Build step 4, Story Requests and streaming generation, went like this:

1. **Grilling.** The agent put 19 open decisions to me in numbered rounds, each with a recommended answer: how Reading Age is derived from the Children's ages, length targets in words, what the prompt gets, what happens to a story when the phone locks mid-generation, and which text model to use.
2. **Looking it up instead of asking.** For the model question, the agent pulled the list of models OpenRouter routes with zero data retention (Gemini wasn't on it), priced each one, and ran the [comparison](docs/process/model-comparison/). I read the stories and accepted its recommendation, Opus.
3. **Writing it down.** Two answers were hard to reverse, so they became ADRs: [generation outlives the request](docs/adr/0003-generation-outlives-request.md) and [the story output format](docs/adr/0004-story-output-format.md). The rest went into the [decision record](docs/process/mvp-design.md) and the [glossary](GLOSSARY.md).
4. **Building against a definition of done.** Unit tests for the logic (Reading Age, prompt assembly, parsing the output format), then a real story generated against the deployed container, with the stream dropped after 8 seconds and reopened, the way a locked phone would, to prove generation survives it.
5. **Check-in.** I reviewed the running app, not the diff, before step 5 started.

## Stack

SvelteKit (SSR, adapter-node) with Svelte 5, SQLite via better-sqlite3, one Docker container. Story text comes from [OpenRouter](https://openrouter.ai/) (default model: Claude Opus), streamed to the reader over server-sent events. Generation runs detached from the request, so a locked phone doesn't lose a story (ADR 0003).

## Running it

```sh
cp .env.example .env      # set OPENROUTER_API_KEY; TEXT_MODEL is prefilled
npm install
npm run dev               # http://localhost:5173/bedtijd, data in ./data
npm test                  # unit tests
npm run check             # type check
docker compose build      # builds the image bedtijd:latest
```

The app is built to live under `/bedtijd` (ADR 0005). The image listens on port 3000 and keeps its database in `/data`. When it runs behind a proxy, set `ORIGIN` to the public origin, or form posts are rejected.

There is no login: run it only where your network already decides who can reach it (ADR 0001).

## License

Public domain ([Unlicense](UNLICENSE)).
