# Free-tier requirements

Reviewed against official documentation on 2026-11-27. These are limited free tiers, not promises of permanent unlimited service. Recheck official pages before a major demonstration or ownership transfer.

| Service               | Intended use                                | Relevant free-tier conditions                                                                                                                                                                      |
| --------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Supabase Free         | Persistent PostgreSQL and optional Realtime | 500 MB database, 5 GB egress, 50,000 monthly active users, up to two active projects. Free projects pause after one week of inactivity. The application does not use file storage or paid add-ons. |
| Cloudflare Pages Free | Static HTML/CSS/JS, public HTTPS URL        | 500 builds/month, one concurrent build, 20,000 files, maximum individual asset size 25 MiB. This app uses no Pages Functions. Direct Upload builds locally.                                        |
| GitHub Free           | Optional source-code repository             | Public/private repositories are available. CI is not required for the supplied deployment workflow; do not enable paid Actions usage for this demo.                                                |
| Open-source packages  | Build and application libraries             | No paid API keys or model calls. Development dependencies run locally; production is static frontend plus Supabase.                                                                                |

Sources: [Supabase pricing](https://supabase.com/pricing), [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/), [Cloudflare Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/), [GitHub pricing](https://github.com/pricing).

## Demonstration readiness

The owner needs free Cloudflare/Supabase accounts. Judges need only the public HTTPS URL, an internet connection, and a modern browser. No judge registration, developer API key, payment, app store, or subscription is needed.

Before judging, confirm the Supabase project is active and the app can query it. If paused, restore it in Supabase and verify a write/read roundtrip. Keep usage within the Free plan; the public demo is intentionally writable by strangers and can consume quotas. Do not enable paid upgrades or add-ons to recover capacity automatically.

Realtime has its own plan limits and may disconnect when unavailable or over quota. Hydroloo is functional through normal database queries and its 30-second visible-tab/focus refresh fallback. Large record counts or many simultaneous visitors increase query traffic. The app is intended for a small hackathon demonstration, not unbounded public production traffic.

There is no automatic paid failover, custom domain requirement, external font service, analytics tracker, AI model dependency, or mobile developer account. Free hosting provides the public subdomain and HTTPS.
