# 0015. A static showcase as the first public site

Status: Accepted, 2026-12-24. [0016](0016-analysis-in-the-browser.md) lets visitors analyse repositories.

## Context

The owner wants a free public site on Cloudflare. Importing a repository needs the API, a worker that runs Git and separate processes, and PostgreSQL. None of these fit the free plan.

## Decision

- `pnpm build:site` builds the web app in the `showcase` mode. Its first page lists cities analysed in advance instead of the import form.
- Their snapshots are in `apps/web/public/cities`, listed in `apps/web/src/cities.ts`. They hold paths, symbol names and metrics, never source code. The source viewer still reads the code from GitHub.
- `wrangler.jsonc` at the root tells Cloudflare to run that build and publish `apps/web/dist` as static files. No code of ours runs on a server.
- The pages `/city/<name>` also exist in the full version.

## Consequences

- Visitors cannot import repositories there. The page says so and links to the instructions to run Structyra.
- To add or refresh a city, run `pnpm analyze <url> apps/web/public/cities/<name>.json`, and add a new one to `cities.ts`. A new snapshot schema needs all of them again, and a test fails until then.
