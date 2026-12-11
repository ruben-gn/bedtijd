# Story generation outlives the request

Generating a Story takes 30–90 s, and at bedtime the Parent's phone locks or switches apps mid-stream. So a Story Request does not stream straight back on its own HTTP request: it creates a `story` row with status `generating` and starts generation on the server, detached from the request. Text is written to the database as it arrives; the reader subscribes over SSE (live progress held in memory, falling back to the database) and can reconnect at any time.

## Consequences

- A dropped connection never wastes a generation; reopening the reader shows the Story so far or finished.
- Rows can be left `generating` by a server restart. On boot they are set to `failed` ("onderbroken") and can be regenerated.
- Parallel generations are allowed; there is no queue.
