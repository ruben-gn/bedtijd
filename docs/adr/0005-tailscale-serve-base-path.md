# Served through Tailscale Serve at /bedtijd

Bedtijd runs on a home server from a separate deployment stack, published only on the tailnet IP, and is reached at `https://<host>.<tailnet>.ts.net/bedtijd` through `tailscale serve` on that machine. That gives a real TLS certificate, which installing the PWA requires, without running a proxy of our own. That's why the app is built with `paths.base: '/bedtijd'` and runs with `ORIGIN` set to that host, which its CSRF check needs.

## Considered Options

- Caddy on port 80 for `http://<host>/bedtijd`: no HTTPS, so no PWA install.
- Separate ports with no paths: no TLS.

## Consequences

- Never `tailscale funnel` this machine and never set a Tailscale operator: the app has no auth (0001).
- Form posts only work through the HTTPS host.
