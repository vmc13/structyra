# Status

Last updated: 2026-12-22

**Current phase: 01 Repository Intelligence, in progress. Phase 00 is complete and its CI passed on GitHub.**

## Implemented

- Monorepo with pnpm and Turborepo, strict TypeScript, ESLint, Prettier, commit hooks, package boundary check, licence check and a GitHub Actions workflow for Linux and Windows.
- `@structyra/core`: repository path validation and locale-independent ordering, with tests.
- `@structyra/git-integration`: GitHub URL validation, ref resolution, and reading one commit without a checkout, with size, count and time limits, cleanup, and tests against hostile repositories.

There is no application, analysis, API or city yet.

## Decided by the owner on 2026-12-22

- Positioning around evidence, simulation and stable places.
- PostgreSQL as the queue backend, without Redis in the MVP (ADR 0004).
- "Night survey" visual direction and street layout preference (ADR 0006).
- The owner searched for the Structyra name and found it apparently free.

## Next in Phase 01

1. Core contracts: files, symbols, dependencies and metrics.
2. TypeScript and JavaScript analyzer with fixtures.
3. Python analyzer with fixtures.
4. Graph metrics, then database, queue, worker and API.

## Environment notes

- Developed on Windows 11, Node 24.22.1, pnpm 12.9.1, Git 2.55.0, Docker 29.8.0.
- GitHub CLI is not installed. It is only needed to manage GitHub from the terminal.

## Unverified assumptions

- Rendering and layout performance targets.
- BullMQ on PostgreSQL under sustained load or across database restarts.
