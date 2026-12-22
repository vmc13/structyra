# Status

Last updated: 2026-12-22

**Current phase: 00 Foundation, complete locally. CI has not run on GitHub yet.**

## Implemented

- Monorepo with pnpm and Turborepo, strict TypeScript, ESLint, Prettier, commit hooks, package boundary check, licence check and a GitHub Actions workflow for Linux and Windows.
- `@structyra/core`: repository path validation and locale-independent ordering, with tests.

There is no application, analysis, API or city yet.

## Decided by the owner on 2026-12-22

- Positioning around evidence, simulation and stable places.
- PostgreSQL as the queue backend, without Redis in the MVP (ADR 0004).
- "Night survey" visual direction and street layout preference (ADR 0006).
- The owner searched for the Structyra name and found it apparently free.

## Next: Phase 01

1. Push to GitHub and confirm CI passes on both systems.
2. Spike: bare, filtered Git fetch with hostile fixtures (ADR 0005).
3. Spike: BullMQ on PostgreSQL with worker crash recovery, retries and events (ADR 0004).
4. Core contracts, then the TypeScript/JavaScript analyzer.

## Environment notes

- Developed on Windows 11, Node 24.22.1, pnpm 12.9.1, Git 2.55.0, Docker 29.8.0.
- GitHub CLI is not installed. It is only needed to manage GitHub from the terminal.

## Unverified assumptions

- Rendering and layout performance targets.
- BullMQ crash recovery on PostgreSQL.
- Bare, filtered fetch behaviour against GitHub.
