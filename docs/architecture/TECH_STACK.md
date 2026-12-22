# Tech stack

Versions read from the npm registry on 2026-12-22. The main packages were installed together in a scratch project with pnpm 12.9.1 and Node 24.22.1 on Windows, with install scripts disabled. That checks dependency resolution, not runtime behaviour.

## Selected

| Area                  | Choice                                                                                                    |
| --------------------- | --------------------------------------------------------------------------------------------------------- |
| Runtime and workspace | Node 24, pnpm 12, Turborepo 2.11                                                                          |
| Language              | **TypeScript 6.0.3** (not 7, see below)                                                                   |
| Web                   | React 19.2, Vite 8.4, React Router 8.5, Tailwind CSS 4.3, shadcn/ui, Radix UI 1.9                         |
| State and data        | Zustand 5.1, TanStack Query 5, Zod 4.6                                                                    |
| Motion and code       | Motion 15, CodeMirror 6 for source code (lazy, ADR 0011)                                                  |
| 3D                    | three 0.188, React Three Fiber 9.8, Drei 10.7                                                             |
| Graph                 | Graphology 0.26, Sigma 4.1, `@react-sigma/core` 6.0                                                       |
| API                   | Fastify 5.12, `@fastify/swagger` 9.10, `fastify-type-provider-zod` 7.0, Pino 10                           |
| Analysis              | `web-tree-sitter` 0.27 with grammars for TypeScript 0.23, JavaScript 0.25 and Python 0.25                 |
| GitHub and Git        | Git CLI; Octokit only when a feature needs the GitHub REST API                                            |
| Data and queue        | PostgreSQL, Drizzle 0.45, BullMQ 6.9 on its PostgreSQL backend (ADR 0004)                                 |
| Quality               | ESLint 10, typescript-eslint 8, Prettier 3, Husky 9, lint-staged 17, commitlint 21, dependency-cruiser 18 |
| Tests                 | Vitest 5.1, React Testing Library 16, Playwright 1.66, Testcontainers 12                                  |

ELK.js is added only if the graph of paths needs a hierarchical layout. Exact versions will be pinned by the lockfile.

## Compatibility findings

| Finding                                                                                                                                       | Consequence                                                       |
| --------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| typescript-eslint accepts TypeScript below 6.1. TypeScript 7.1.2 replaces the classic Compiler API; its root export is only a version module. | Use 6.0.3. ADR 0002                                               |
| Native Tree-sitter grammars ask for incompatible cores: TypeScript wants 0.21, JavaScript and Python want 0.25.                               | Use the WebAssembly builds shipped in the same packages. ADR 0003 |
| React Three Fiber 9.8 requires React below 19.4.                                                                                              | Upgrade React and Fiber together                                  |
| `fastify-type-provider-zod` wants `openapi-types` 12, while 13 is the latest.                                                                 | Pin `openapi-types` to 12.1.3                                     |
| Drizzle is still below 1.0.                                                                                                                   | Isolate it in `packages/database`                                 |

## Checks performed

- All four WebAssembly grammars (TypeScript, TSX, JavaScript, Python) loaded and parsed samples without errors. A Python import query returned the expected module.
- `web-tree-sitter` parsed 3,000 installed JavaScript files (17.7 MB) in 4.8 seconds, about 3.7 MB/s on one thread, including file reads, with no syntax errors. One run, one machine; symbol extraction not included.
- TypeScript 6.0.3 resolved a path alias through an in-memory host and reported missing modules, without touching the disk.

Not yet checked: rendering performance, browser build, production Docker images. Git fetching and the queue were checked later: see ADRs 0004 and 0005.

## Licences

Structyra can use MIT. The production dependencies in the scratch project were MIT, Apache-2.0, ISC, BSD, 0BSD or BlueOak-1.0.0, with these exceptions:

- `elkjs`: EPL-2.0 or GPL-3.0-or-later. If added, use it unmodified under EPL-2.0 and keep its notice.
- `lightningcss`: MPL-2.0, a build tool.
- One package offered under MPL-2.0 or Apache-2.0: use Apache-2.0.

CI will check licences and generate third-party notices. This is an engineering review, not legal advice.
