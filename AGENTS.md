# Structyra: agent instructions

Structyra turns Git repositories into explorable 3D worlds backed by traceable static analysis.
Tagline: _Your code is a world. Explore it._

## Start of session

1. Read `docs/development/STATUS.md`, then the documents relevant to the task.
2. Check the real state of the repository. If it disagrees with the docs, trust the code and fix the docs.

## End of a step

1. Run the relevant checks and tests. Report failures as failures.
2. Update `STATUS.md`, and `CHANGELOG.md` when behaviour changed.
3. Record significant technical decisions as an ADR in `docs/adr/`.

## Non-negotiable rules

- **Never execute analysed code.** No installs, builds, hooks, submodules or repository-supplied Git config. Never check out a working tree. See the threat model in `docs/architecture/ARCHITECTURE.md`.
- **Never present unfinished work as finished.** No fake features or placeholder screens. Docs separate implemented, proposed and future.
- **Every visual element of the city maps to a code fact** and the UI can explain the mapping. Scenery is allowed only outside the edge of the city, and the UI says it carries no data.
- **Every dependency carries its resolution status.** Never show a guess as a fact.
- **Engines are pure and deterministic.** No I/O, clock, `Math.random` or locale-dependent sorting in `core`, `graph-engine`, `city-engine`, `simulation-engine` or `game-engine`.
- **No business rules in `apps/web`.** It renders what the engines return.
- **No AI assistant branding or AI runtime dependency** in the product.
- Everything in the repository is written in English, except the translations of the interface in `apps/web/src/messages/`. Every new text needs both languages.
- Do not copy code from GPL/AGPL projects (for example Gource, thalida/codecity).

## Parallel work

One coordinator owns integration, contracts and final validation. Agree on contracts before splitting work. Two agents never edit the same files at once; use worktrees when scopes are close.

## Map

| Topic                             | Document                            |
| --------------------------------- | ----------------------------------- |
| Vision and differentiation        | `docs/product/VISION.md`            |
| Requirements and MVP acceptance   | `docs/product/PRD.md`               |
| Visual direction                  | `docs/product/DESIGN.md`            |
| Architecture, contracts, security | `docs/architecture/ARCHITECTURE.md` |
| Versions and compatibility        | `docs/architecture/TECH_STACK.md`   |
| Decisions                         | `docs/adr/`                         |
| Phases                            | `docs/roadmap/ROADMAP.md`           |
| Conventions                       | `docs/development/CONVENTIONS.md`   |
| Current state                     | `docs/development/STATUS.md`        |
| Research                          | `docs/research/BENCHMARK.md`        |
