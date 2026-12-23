# Roadmap

The first public MVP is phases 00 to 03. A phase ends when its acceptance criteria pass and `STATUS.md` is updated.

| Phase                          | Depends on                | Deliverables                                                               | Accepted when                                                                           | Tests                                               |
| ------------------------------ | ------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | --------------------------------------------------- |
| **00 Foundation**              | Plan approval             | Research, docs, monorepo, shared config, CI, licence check                 | A clean clone installs, lints, type-checks, tests and builds in CI on Linux and Windows | CI pipeline                                         |
| **01 Repository Intelligence** | 00                        | Git reader, analyzers, graph metrics, database, API, worker, SSE           | PRD acceptance 1, 2, 4 and 5 pass; an analysis can be requested and read over HTTP      | Unit, fixtures, malicious fixtures, Testcontainers  |
| **02 Procedural City**         | 01                        | Layout engine, renderer, camera, selection, level of detail, design tokens | PRD acceptance 3 passes; performance targets measured                                   | Determinism, layout properties, rendering benchmark |
| **03 Architecture Explorer**   | 02                        | Inspector, source viewer, search, lenses, 2D graph, share links            | PRD acceptance 6, 7 and 8 pass                                                          | Component, Playwright, accessibility                |
| **04 Simulation**              | 03                        | Virtual moves, dependency edits, undo/redo, before/after                   | Undo restores the exact state; the original snapshot never changes                      | Property-based and unit                             |
| **05 Gamification**            | 04                        | Challenges, scoring, progression                                           | Known metric-gaming strategies in the test suite earn no net score                      | Adversarial scoring cases                           |
| **06 Time Machine**            | 02                        | Sampled history, timeline, comparison, image export                        | Unchanged buildings keep their place within the threshold set in Phase 02               | History fixtures, stability                         |
| **07 Public Release**          | 03, then each later phase | Security and accessibility review, demo, deployment, public docs           | No open high-severity findings; a newcomer can self-host from the README                | Full suite and manual audit                         |

A reduced Phase 07 pass is needed to publish the MVP after Phase 03.

## Order inside the next phases

- **00**: workspace and config, CI, then one minimal package proving the pipeline.
- **01**: Git reader spike, core contracts, TypeScript/JavaScript analyzer, Python analyzer, graph metrics, persistence and queue, API.
- **02**: layout spike, renderer benchmark with synthetic data, city engine, interaction, visual polish.

On 2026-12-22 the owner approved a change of order: a first version of the city, running on a local snapshot file, comes before Python, persistence, the queue and the API. The acceptance criteria of each phase stay the same.

On 2026-12-23 the owner approved a first part of Phase 05 early: the Detective mode, whose missions need no simulation (ADR 0014). Challenges that change the architecture still wait for Phase 04.

Core contracts come first. After that the analyzers, Git reader and graph engine can be built in parallel.
