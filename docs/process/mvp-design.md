# Bedtijd MVP design

Date: 2026-12-11 · Status: decided · amended 2026-12-11 (step 1 results, step 4 grilling), 2026-12-12 (step 6 grilling)

## Context
Bedtime story app for one household: LLM-generated Dutch stories via OpenRouter, read aloud by the Parent. Terms live in the repo's GLOSSARY.md (Child, Parent, Story, Story Request, Reading Age, Illustration, Cast, Favourite).

## Options considered
- **Kid-driven / interactive stories** — rejected: Parent drives, non-interactive; interactive is post-MVP.
- **Single cover image** — rejected for ≤3 inline Illustrations at LLM-marked scene breaks.
- **Image consistency via text-only Cast descriptions** — superseded (step 1 test): reference images on MAI keep characters far more consistent for ~$0.002 extra per image.
- **Krea 2 / Seedream / Flux / GPT Image** — Seedream, Flux, GPT Image excluded by the account's ZDR requirement; Krea allowed but largely ignores reference images.
- **Second-pass safety checker** — rejected: Parent is the human in the loop.
- **Python stack** — ruled out by user; SvelteKit SSR chosen.

## Decision
- Single-household PWA, self-hosted, no app auth (network layer gates). SvelteKit SSR + SQLite, one Docker container, images on disk.
- Child: name, birth date (age derived, never stored), free-text likes, free-text avoid-list. Audience, not protagonist. Deleting a Child keeps their Stories.
- Story Request: Children (multi-select), length (short/medium/long ≈ 3/7/12 min), optional free-text wish. Reading Age = ages averaged skewed to youngest, +1; overridable per request.
- Generation: Dutch only, strong text model via env var, streamed. Prompt gets all likes, avoid-list, and last ~10 Story titles+summaries to avoid repeating plots or reusing characters (recurring characters wait for persistent Characters). House style: calm, sleepy ending.
- Illustrations: ≤3, LLM marks scene breaks with image prompts; Cast descriptions + fixed config style in every prompt; text first, images fill in async. Illustration 1 is generated from descriptions; it is passed as reference image to Illustrations 2–3. Image model via env var, default `microsoft/mai-image-2.7-flash` (~$0.011/image with 1 reference, ~$0.035/Story).
- OpenRouter images API (verified 2026-12-11): `POST /api/v1/images` `{model, prompt, aspect_ratio:"3:2", response_format:"b64_json", input_references:[{type:"image_url", image_url:{url:"data:image/png;base64,..."}}]}` → `data[0].b64_json` (raw base64), `usage.cost`. Account enforces ZDR: only Krea and Microsoft MAI image models are routable. MAI drifts toward bright sunsets: style line should push dim/blue-hour light.
- Step 4 (grilled 2026-12-11): generation detached from the request, SSE reader (ADR 0003); marked-up plain-text output TITEL/[[SCENE:]]/===/SAMENVATTING/CAST (ADR 0004). Schema `story` + `story_child` (ON DELETE CASCADE). Reading Age `floor((youngest+mean)/2)+1`, overridable 2–12. Length targets 400/900/1500 words, prompt-only. English system prompt, hard rule Netherlands Dutch; likes per Child, avoid-lists merged and beat the wish. Repeat-avoidance: last 10 done Stories per selected Child, merged. Form: ≥1 Child, all checked, medium default. Routes `/stories/new`, `/stories/[id]`. Regenerate overwrites same row; failure keeps partial text. Boot marks `generating` → `failed`. `TEXT_MODEL` required, default `anthropic/claude-opus-5.5` (best Dutch of 6 ZDR models tested; ~$0.08/long Story; Sonnet 5.5 fallback). Gemini not ZDR-routable.
- Step 6 (grilled 2026-12-12): `illustration` table (story, position, status, prompt, cost, error; CASCADE), PNG as returned at `DATA_DIR/illustrations/<story>/<n>.png`, deleted with Story. Starts automatically after text `done` in the same detached generator: #1, then #2–3 in parallel with #1 as reference (no reference if #1 failed). SSE stays open and pushes per-Illustration events; dim placeholders, failures leave no gap. One "Illustraties maken" button generates missing/failed ones (also backfills old Stories). Regenerate deletes Illustrations; boot marks `generating` → `failed`. Per-Illustration cost; reader shows Story total. Style line A (watercolour, dim blue-hour) is a code constant, chosen from a 9-image comparison (~$0.031/Story, ~30 s). Prompt gets only Cast members named in the scene; system prompt tells the LLM to use exact Cast names in SCENE. Library stays text-only.
- Library: all Stories saved; regenerate replaces; Favourites. Reader: dark, large type, text + Illustrations, no TTS.

## Rationale
- Parent-in-the-loop keeps UI and safety simple.
- Variety of plots is the main quality risk for a nightly app.
- Cast is the seed of post-MVP persistent Characters.

## Consequences & follow-ups
Build order, checking in with the user after each step:
1. ~~Verify OpenRouter image-generation API~~ — done 2026-12-11
2. ~~SvelteKit + SQLite + Docker scaffold~~ — done 2026-12-11 (SvelteKit 3, better-sqlite3, migrations via PRAGMA user_version)
3. ~~Child CRUD~~ — done 2026-12-11 (`/children`, hard delete)
4. ~~Story Request + streaming generation~~ — done 2026-12-11 (live at the home server via hub + tailscale serve, ADR 0005; Opus effort low)
5. ~~Library / Favourites~~ — done 2026-12-12 (Library on `/`, Favourite toggle + delete on reader; regenerate clears Favourite)
6. ~~Illustrations~~ — done 2026-12-12 (style A watercolour, ~$0.031 and ~30 s per Story after the text; "Illustraties maken" backfills)
Post-MVP: persistent Characters (created or promoted from a Cast, each keeping a reference image), multiple named Worlds, Child as protagonist (appearance field, no photos), TTS, interactive stories.

## Revisit if
- OpenRouter image output is unusable or too costly.
- Dutch prose quality from the chosen model disappoints.
