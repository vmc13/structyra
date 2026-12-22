# Status

Last updated: 2026-12-22

**Current phase: 01 Repository Intelligence, in progress, with a first version of the Phase 02 city built early. Phase 00 is complete and its CI passed on GitHub.**

## Implemented

- Monorepo with pnpm and Turborepo, strict TypeScript, ESLint, Prettier, commit hooks, package boundary check, licence check and a GitHub Actions workflow for Linux and Windows.
- `@structyra/core`: repository path validation and locale-independent ordering, with tests.
- `@structyra/git-integration`: GitHub URL validation, ref resolution, and reading one commit without a checkout, with size, count and time limits, cleanup, and tests against hostile repositories.
- `@structyra/contracts`: validation of the snapshot document.
- `@structyra/analyzer`: TypeScript, JavaScript and Python symbols, complexity and dependencies with resolution status, rule and line.
- `@structyra/graph-engine`: dependency index and dependency cycles (ADR 0009). No paths or centrality yet.
- `@structyra/city-engine`: deterministic city layout (ADR 0006).
- `@structyra/database`: one PostgreSQL table for analyses, migrations applied on start, and the job queue.
- `apps/worker`: takes analyses from the queue and parses files in a restricted process (ADR 0010). It also holds the `pnpm analyze <url>` command.
- `apps/api`: request an analysis, follow its status live, and download the snapshot. Requests are limited per client address.
- `apps/web` (`pnpm dev`): import a public repository from the browser with live progress, and explore it as a 3D city, with houses, blocks and towers, lit windows, streets, trees and surrounding scenery, camera, search, selection, dependency lines, inspector, four lenses, dependency cycles, and a source viewer that marks the lines of each dependency.

Not built: 2D view, OpenAPI document, deployment images. The address of an analysis can be shared, but it does not restore the selection or the lens yet.

## Decided by the owner on 2026-12-22

- Positioning around evidence, simulation and stable places.
- PostgreSQL as the queue backend, without Redis in the MVP (ADR 0004).
- "Night survey" visual direction and street layout preference (ADR 0006).
- The owner searched for the Structyra name and found it apparently free.
- First city before the rest of Phase 01, so that it can be seen running early.
- Buildings that look like buildings, and scenery around the city.

## Measured

- Analysis of real repositories, including download: zod 5.7 s (534 code files), vite within 11 s (2,210).
- 6,395 verified relative dependencies in zod, zustand, excalidraw and vite matched an independent check, with no difference. This is not the manual sample the PRD asks for.
- Python, including download: Flask 3.1 s (108 code files), Poetry 10.4 s (481), Django 15.0 s (3,471), with other analyses running at the same time. Every import statement and 49,690 symbols matched CPython's own parser (ADR 0008). The targets of absolute imports were not checked independently.
- Drawing one frame of a synthetic city of 10,000 buildings and 4,265 trees on Intel UHD integrated graphics, waiting for the GPU, with streets, windows and scenery: median 19 ms and worst 23.5 ms at 2400x1350 with the page visible. Another run at 1920x1080 with the page hidden and the graphics card shared gave about 30 ms. Real frame rate was not measured, nor any discrete GPU.

## Next

1. Remaining graph metrics: instability, reachability and paths.
2. 2D view, and links that restore the selection and lens.
3. Deployment with Docker Compose.

## Known limitations

- The source viewer opens code files only. Other files link to GitHub.
- The PRD limit of two analyses at once per client is not enforced. There is a limit of ten requests per minute for each address, and the worker runs two analyses at once in total.
- If the worker is killed, its temporary directory stays until a worker starts at least ten minutes later.
- Stored analyses are never deleted.
- Cycles include imports written inside functions, and TypeScript imports used only for types without the `type` keyword (ADR 0009).
- Python imports are resolved from file names alone. ADR 0008 lists the gaps.
- Tree-sitter reports syntax errors in a few valid files (for example 4 of 528 in zod). The inspector warns about them. The cause has not been investigated.
- Every file that is not code is one tree, without a limit. Repositories with tens of thousands of them were not tested.
- One new file can still move other buildings noticeably in some cities (ADR 0006).
- Without WebGL a message is shown and search and the inspector are meant to keep working. This was not tested in a browser without WebGL.

## Environment notes

- Developed on Windows 11, Node 24.22.1, pnpm 12.9.1, Git 2.55.0, Docker 29.8.0.
- GitHub CLI is not installed. It is only needed to manage GitHub from the terminal.

## Unverified assumptions

- Real frame rate in a visible window, and performance on a discrete GPU.
- BullMQ on PostgreSQL under sustained load or across database restarts.
