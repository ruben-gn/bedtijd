# No authentication in the app

Bedtijd has no login, sessions or user accounts. Whoever can reach it on the network is the Parent. It runs self-hosted for one household, and access is controlled outside the app (LAN, VPN or reverse proxy), so an in-app login would only add friction at bedtime and protect nothing extra. It is hard to retrofit: every route and the reader assume a single trusted caller.

## Consequences

- Never expose the container directly to the internet; anyone who reaches it can read every Story and spend OpenRouter credit.
