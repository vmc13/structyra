# Product requirements

Status: **approved** on 2026-12-22. See `../development/STATUS.md` for what is implemented.

## MVP scope (phases 00 to 03)

| ID  | Requirement                                                                                                        |
| --- | ------------------------------------------------------------------------------------------------------------------ |
| F1  | Import a public GitHub repository by URL, optionally at a branch, tag or SHA                                       |
| F2  | Show live progress and actionable errors for queued analyses                                                       |
| F3  | Analyse TypeScript, JavaScript and Python: files, classes, functions, imports                                      |
| F4  | Label each dependency `verified`, `inferred`, `ambiguous`, `unresolved` or `external`, with source line and reason |
| F5  | Compute lines of code, cyclomatic complexity, fan-in, fan-out, instability, cycles and reachability                |
| F6  | Generate a deterministic city: districts are directories, buildings are files                                      |
| F7  | Navigate, select, search and filter; recolour by language, complexity or coupling                                  |
| F8  | Inspect a building: metrics, symbols, incoming and outgoing dependencies, read-only source                         |
| F9  | Show a 2D graph with cycles, paths between two files and impact set                                                |
| F10 | Offer a 2D alternative that supports the same inspection tasks                                                     |
| F11 | Share a link that restores the snapshot, selection and lens                                                        |
| F12 | Show analysis coverage and limitations for each snapshot                                                           |

Files in other languages appear as buildings with line counts and no dependency claims. Files that are not code appear as trees.

The Detective mode was added on 2026-12-23 (ADR 0014). It is not needed to accept the MVP.

Out of the MVP: private repositories, accounts, Sandbox, Challenge, Time Machine, class-level cities, video export.

## Default limits (configurable, to be validated in Phase 01)

| Limit                          | Value     |
| ------------------------------ | --------- |
| Data fetched for one commit    | 500 MB    |
| Entries in the commit          | 100,000   |
| Source files analysed          | 20,000    |
| Single file                    | 1 MB      |
| Total analysis time            | 5 minutes |
| Concurrent analyses per client | 2         |

Exceeding a limit is reported to the user, never silently truncated.

## Non-functional targets

These are targets, not measurements.

- 10,000 buildings at 60 fps on a discrete GPU and 30 fps on integrated graphics, at 1080p.
- City layout for 10,000 files under 1 second, without blocking the interface.
- Repository with 2,000 source files analysed in under 60 seconds, excluding queue time.
- WCAG 2.2 AA for the interface; all inspection tasks possible by keyboard and without WebGL.
- Runs with `docker compose up`, with no paid service.

## MVP acceptance criteria

1. Fixture repositories produce exactly the expected files, symbols, dependencies and statuses.
2. On three real repositories chosen in Phase 01, a manual sample of 100 `verified` edges per repository has at least 98 correct.
3. The same commit and engine versions give a byte-identical city on Windows and Linux.
4. Malicious fixtures (traversal paths, symlinks, submodules, hooks, oversized and deeply nested files) execute nothing, write nothing outside the job directory and end in a clean error or a safe result.
5. Temporary data is gone after success, failure, timeout and worker restart.
6. The Playwright journey passes: paste URL, watch progress, explore, find a file, read its source, follow a dependency, open a cycle, share the link.
7. Performance targets above are measured and published with the hardware used.
8. The README shows real screenshots and only implemented features.
