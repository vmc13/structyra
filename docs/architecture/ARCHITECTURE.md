# Architecture

Status: **approved** on 2026-12-22. Everything in the diagram exists for local use. Deployment and the OpenAPI document do not. See `../development/STATUS.md`.

A modular monolith with an independent worker. Pure engines sit in the middle and I/O stays at the edges.

```mermaid
flowchart LR
  Web[apps/web] -->|REST and SSE| Api[apps/api]
  Api --> Db[(PostgreSQL)]
  Api -->|enqueue| Queue[BullMQ]
  Queue --> Worker[apps/worker]
  Worker -->|fetch objects| GitHub
  Worker --> Child[Isolated analysis process]
  Worker --> Db
  Web --> Engines[city, graph and game engines]
```

## Packages

| Package             | Responsibility                                        | May depend on                               | Created in |
| ------------------- | ----------------------------------------------------- | ------------------------------------------- | ---------- |
| `core`              | Domain types, identifiers, errors, metric definitions | nothing                                     | 01         |
| `contracts`         | Zod schemas for HTTP, SSE and the snapshot document   | `core`                                      | 01         |
| `analyzer`          | Parsing, symbols, resolution per language             | `core`                                      | 01         |
| `graph-engine`      | Cycles, reachability, paths, centrality               | `core`                                      | 01         |
| `git-integration`   | URL validation, commit resolution, object reading     | `core`                                      | 01         |
| `database`          | Drizzle schema, migrations, queries and the job queue | `core`, `contracts`                         | 01         |
| `city-engine`       | Snapshot to city geometry                             | `core`                                      | 02         |
| `simulation-engine` | Virtual operations, before/after                      | `core`, `graph-engine`                      | 04         |
| `game-engine`       | Missions and scoring; simulated challenges later      | `core`, `graph-engine`, `simulation-engine` | 03, early  |

Shared tool configuration lives at the repository root. UI components live in `apps/web/src/ui` until a second consumer exists. `dependency-cruiser` enforces these directions in CI.

## Analysis flow

1. The API validates the URL, resolves the ref to a commit SHA and looks for an existing analysis with the same repository, SHA and analyzer version.
2. If there is none, it creates the analysis and enqueues a job.
3. The worker fetches the commit into a bare repository and reads objects without a checkout.
4. An isolated child process parses files, resolves dependencies and computes metrics.
5. The worker stores one compressed snapshot document and removes the temporary directory.
6. The browser loads the snapshot, then computes the city. This runs on the main thread because 10,000 files take about 30 ms; move it to a Web Worker if that stops being true.

`pnpm analyze` runs steps 3 and 4 without the database and writes the snapshot to `apps/web/public/local/`, which Git ignores. The web app shows it at `/local`.

The public site has no server. There, a Web Worker reads the commit from GitHub and runs the same analyzer in the browser ([ADR 0016](../adr/0016-analysis-in-the-browser.md)).

## Core contract

```ts
type DependencyStatus = 'verified' | 'inferred' | 'ambiguous' | 'unresolved' | 'external';

interface Dependency {
  from: string; // repository-relative path
  specifier: string; // exactly as written in the source
  status: DependencyStatus;
  targets: string[]; // 1 when verified or inferred, 2+ when ambiguous, otherwise empty
  kind: 'import' | 're-export' | 'dynamic-import' | 'require';
  typeOnly: boolean;
  line: number;
  rule: string; // resolver rule that produced the result
}

interface FileAnalysis {
  path: string;
  language: string;
  codeLines: number;
  syntax?: { complexity: number; symbols: CodeSymbol[]; hasErrors: boolean }; // absent when the language is not parsed
}
```

- **verified**: standard language rules lead to exactly one file in the repository.
- **inferred**: one target, but through a heuristic such as a guessed Python source root.
- **ambiguous**: several files are plausible.
- **unresolved**: looks internal, but no target exists.
- **external**: a package or standard library module.

`verified` describes static resolution. It does not claim the import runs.

File identity is its path. Symbol identity is path plus qualified name. The snapshot document records schema version, analyzer version, commit SHA, coverage and warnings.

## HTTP API

| Method and path                 | Purpose                                                      |
| ------------------------------- | ------------------------------------------------------------ |
| `POST /v1/analyses`             | Request an analysis; returns the existing one on a cache hit |
| `GET /v1/analyses/:id`          | Status                                                       |
| `GET /v1/analyses/:id/events`   | Progress over SSE                                            |
| `GET /v1/analyses/:id/snapshot` | Snapshot document, immutable and cacheable                   |
| `GET /health`                   | Health                                                       |
| `GET /openapi.json`             | Contract, not built yet                                      |

Source code is not stored. The browser reads it from GitHub at the analysed SHA when the viewer opens (ADR 0011). If the repository has disappeared, the city still works and the viewer says why the source is missing.

## Persistence

One table, `analyses`, with one row for each repository, commit and analyzer version. The first plan had three tables, but the other two would only have repeated this key. BullMQ keeps its own tables in the `bullmq` schema. The snapshot column is a compressed document because clients always need all of it. Normalise it when a real cross-snapshot query requires it, expected in Phase 06.

## Determinism

Engines sort by code unit, derive any variation from a hash of the path and carry a version. A city is a function of snapshot, layout version and lens.

## Threat model

Every repository is hostile input.

| Threat                                 | Control                                                                                                                                             |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| SSRF                                   | Accept only `https://github.com/{owner}/{repo}`, parsed then rebuilt; HTTPS only; no redirects to other hosts; restrict worker egress in deployment |
| Command injection                      | `spawn` with an argument array, no shell; validated refs; `--` separators                                                                           |
| Hooks, submodules, Git config          | Bare repository, no checkout, no submodules, `core.hooksPath` set to an empty directory, system and global config ignored                           |
| Path traversal and symlinks            | Repository paths never become filesystem paths; symlinks are recorded, not followed                                                                 |
| Resource exhaustion                    | Size check before and during fetch, file and depth limits, process memory cap, hard timeout, concurrency limit                                      |
| Parser vulnerabilities                 | WebAssembly parser in a separate, restricted process (ADR 0010)                                                                                     |
| Malicious `tsconfig` or `package.json` | Read as data through an in-memory host; `extends` outside the repository is ignored                                                                 |
| Stored XSS                             | Paths and code rendered as text; strict Content Security Policy in deployment                                                                       |
| Leaked secrets in repositories         | File contents never logged or stored                                                                                                                |
| Leftover data                          | Per-job directory removed in `finally`, plus a sweep on worker start                                                                                |
| API abuse                              | Rate limiting and deduplication of identical requests                                                                                               |

## Main technical risks

| Risk                                       | Mitigation                                                        |
| ------------------------------------------ | ----------------------------------------------------------------- |
| Layout is stable but wasteful or ugly      | Spike two layouts at the start of Phase 02 and measure both       |
| Thousands of dependency lines become noise | Aggregate by district; show individual edges only for a selection |
| Python import roots are hard to infer      | Mark heuristics `inferred`; test against real layouts             |
| Labels hurt frame rate and legibility      | Limit labels by zoom level and importance                         |
| GitHub anonymous rate limits               | Optional server token; Git protocol for content; cache by SHA     |
