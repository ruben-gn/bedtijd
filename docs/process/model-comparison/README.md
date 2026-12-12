# Choosing the text model

Done on 11 December 2026, during the grilling for build step 4. The account enforces zero data retention, so the candidates were the six text models OpenRouter would route with ZDR. Gemini wasn't one of them.

Each model got the same prompt: a Dutch bedtime story of about 400 words, about a small dinosaur and the moon. The agent ran the calls, and I read the stories. The unedited outputs are in [`stories/`](stories/). [`samples.html`](samples.html) is the page I read the top three on.

| model | cost (400 words) | ≈ long story | time | Dutch quality |
|---|---|---|---|---|
| **claude-opus-5.5** | $0.024 | ~$0.08 | 17 s | Best. Natural cadence for reading aloud ("Hij ademde in... en uit..."), a second character, and it ends by speaking to the listener ("En slaap lekker, jij"). |
| claude-sonnet-5.5 | $0.013 | ~$0.045 | 14 s | Close behind: sound words ("Tap, tap, tap") and a lovely "Welterusten" sequence at the end. Slightly more generic. |
| gpt-6.1-sol | $0.007 | ~$0.025 | 20 s | Very good: idiomatic, short sentences, playful ("maanosaurus"). |
| claude-haiku-5.5 | $0.0013 | ~$0.005 | 14 s | Clean Dutch, but turns preachy: the moon explains how it reflects sunlight. |
| deepseek-v4-pro | $0.019 | ~$0.07 | 65 s | Dense paragraphs that read aloud poorly, and slow. |
| mistral-large-4 | $0.020 | ~$0.07 | 77 s | A spelling error ("wachte"), a yellow moon that is suddenly silver, and slow. |

**Decision:** Opus 5.5, with Sonnet 5.5 as the fallback. These stories get read aloud every night, and the better prose costs well under €1 a month extra.

## Reasoning effort

On OpenRouter, Opus 5.5 can't switch reasoning off: the `opus-off` call was rejected. Only the effort can be lowered. So the same model got the real Bedtijd prompt (format rules, a likes list and an avoid-list, about 400 words, reading age 6) at four effort levels:

| effort | reasoning tokens | cost | time |
|---|---|---|---|
| default | 1,147 | $0.054 | 27 s |
| medium | 1,333 | $0.056 | |
| low | 0 | $0.030 | 17 s |
| minimal | 0 | $0.030 | |

Both stories are in [`samples.html`](samples.html#r-low). **Decision:** effort `low`. It costs about half as much and shows the first word about ten seconds sooner, which matters for a story that streams onto the screen while a child waits.
