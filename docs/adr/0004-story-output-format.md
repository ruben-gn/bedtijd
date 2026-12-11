# Story output is marked-up plain text, not JSON

The text model returns plain text with light markers, because JSON streams badly and would show no readable text until parsed:

```
TITEL: …
<body paragraphs, with [[SCENE: english image prompt]] at ≤3 scene breaks>
===
SAMENVATTING: 1–2 sentences
CAST: name — fixed visual description (one per line)
```

Scene markers and Cast are requested from the first version, so Illustrations (build step 6) need no prompt rework.

## Consequences

- The parser must handle markers split across stream chunks.
- The raw output is stored next to the parsed fields, so the format can be re-parsed if it changes.
- Until Illustrations exist, the reader hides scene markers.
