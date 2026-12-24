# Status

Last updated: 2026-12-24

**Current phase: 01 Repository Intelligence, in progress, with a first version of the Phase 02 city built early. Phase 00 is complete and its CI passed on GitHub.**

## Implemented

- Monorepo with pnpm and Turborepo, strict TypeScript, ESLint, Prettier, commit hooks, package boundary check, licence check and a GitHub Actions workflow for Linux and Windows.
- `@structyra/core`: repository path validation and locale-independent ordering, with tests.
- `@structyra/git-integration`: GitHub URL validation, ref resolution, and reading one commit without a checkout, with size, count and time limits, cleanup, and tests against hostile repositories.
- `@structyra/contracts`: validation of the snapshot document.
- `@structyra/analyzer`: TypeScript, JavaScript and Python symbols, complexity and dependencies with resolution status, rule and line.
- `@structyra/graph-engine`: dependency index and dependency cycles (ADR 0009). No paths or centrality yet.
- `@structyra/city-engine`: deterministic city layout (ADR 0006).
- `@structyra/game-engine`: the missions of the Detective mode, their answers and proofs, and the stars (ADR 0014).
- `@structyra/database`: one PostgreSQL table for analyses, migrations applied on start, and the job queue.
- `apps/worker`: takes analyses from the queue and parses files in a restricted process (ADR 0010). It also holds the `pnpm analyze <url>` command.
- `apps/api`: request an analysis, follow its status live, and download the snapshot. Requests are limited per client address.
- `apps/web` (`pnpm dev`): import a public repository from the browser with live progress, and explore it as a 3D city, with houses, blocks and towers, lit windows, neon, streets with moving cars and people that stand for dependencies and symbols, trees and surrounding scenery at dusk (ADR 0013), a legend with drawings of what each thing stands for, an interface in English and Brazilian Portuguese, camera, search, selection, dependency lines, inspector, five lenses, dependency cycles, a source viewer that marks the lines of each dependency, links that restore the selection, lens and open code, and a Detective mode with missions and an optional fog. The same city can be seen as a 2D map (ADR 0012), which works with the keyboard and without WebGL.
- `/github/<owner>/<name>` on the public site: analysis in the browser with the same analyzer (ADR 0016). Its snapshots of Flask, httpx and zod were identical to those of the server.
- Phones have their own layout: a menu at the top, and the selected file and the mission at the bottom.
- Static showcase for Cloudflare (`pnpm build:site`, ADR 0015), with Flask, httpx and zod. Its deployment was simulated with Wrangler 4.177.0, with the same Vite build started without pnpm.

Not built: graph of paths and impact (PRD F9), OpenAPI document, deployment images.

## Decided by the owner on 2026-12-22

- Positioning around evidence, simulation and stable places.
- PostgreSQL as the queue backend, without Redis in the MVP (ADR 0004).
- "Night survey" visual direction, replaced on 2026-12-23 by a cyberpunk dusk (ADR 0013), and street layout preference (ADR 0006).
- The owner searched for the Structyra name and found it apparently free.
- First city before the rest of Phase 01, so that it can be seen running early.
- Buildings that look like buildings, and scenery around the city.

## Measured

- Analysis of real repositories, including download: zod 5.7 s (534 code files), vite within 11 s (2,210).
- 6,395 verified relative dependencies in zod, zustand, excalidraw and vite matched an independent check, with no difference. This is not the manual sample the PRD asks for.
- Python, including download: Flask 3.1 s (108 code files), Poetry 10.4 s (481), Django 15.0 s (3,471), with other analyses running at the same time. Every import statement and 49,690 symbols matched CPython's own parser (ADR 0008). The targets of absolute imports were not checked independently.
- Drawing one frame of a synthetic city of 10,000 buildings and 4,265 trees on Intel UHD integrated graphics, waiting for the GPU, with streets, windows and scenery: median 19 ms and worst 23.5 ms at 2400x1350 with the page visible. Another run at 1920x1080 with the page hidden and the graphics card shared gave about 30 ms. Real frame rate was not measured, nor any discrete GPU.
- One frame of a synthetic city of 10,000 buildings, 4,000 trees, 1,236 streets and 7,056 cars after ADR 0013, on Intel UHD at 1920x1080 with the page visible: median about 19 ms, of which under 3 ms for the traffic. No people were in this test.
- Making the missions: 3 ms for Flask and httpx, 6 ms for zod, and about 60 ms for a synthetic graph of 10,000 files and 50,000 dependencies, in Node.
- Painting the 2D map of a synthetic city of 10,000 buildings in 11,236 streets at 1920x1080, on the processor alone: about 34 ms for the whole city and 17 ms zoomed in, without lines. Real frame rate was not measured, because the browser window was hidden.

## Next

1. Remaining graph metrics: instability, reachability and paths.
2. Deployment with Docker Compose.

## Known limitations

- Detective mode asks the same questions each time a city is played. Progress stays in one browser. Repositories in languages that are not parsed only get the question about lines of code, and those with fewer than five code files get none.
- Links do not restore the position of the camera, only the selected file. They work for people who can reach the same server, so for now only on the same computer.
- The source viewer opens code files only. Other files link to GitHub.
- The PRD limit of two analyses at once per client is not enforced. There is a limit of ten requests per minute for each address, and the worker runs two analyses at once in total.
- If the worker is killed, its temporary directory stays until a worker starts at least ten minutes later.
- Stored analyses are never deleted.
- Cycles include imports written inside functions, and TypeScript imports used only for types without the `type` keyword (ADR 0009).
- Python imports are resolved from file names alone. ADR 0008 lists the gaps.
- Tree-sitter reports syntax errors in a few valid files (for example 4 of 528 in zod). The inspector warns about them. The cause has not been investigated.
- Every file that is not code is one tree, without a limit. Repositories with tens of thousands of them were not tested.
- One new file can still move other buildings noticeably in some cities (ADR 0006).
- The map opens by itself without WebGL. This was only tested in the simulated browser of the unit tests. The map was not tried with a real screen reader or a touch screen.
- On a phone the inspector covers the lower half of the map, which can hide part of the selected file. With the Detective panel open as well, almost nothing of the city is visible until the file is closed.

## Environment notes

- Developed on Windows 11, Node 24.22.1, pnpm 12.10.0, Git 2.55.0, Docker 29.8.0.
- Since 2026-12-24, Smart App Control sometimes blocks the unsigned `pnpm-native.exe` 12.10.0 and `turbo.exe` on the development computer. The tools in `node_modules/.bin` still run.
- GitHub CLI is not installed. It is only needed to manage GitHub from the terminal.

## Unverified assumptions

- Real frame rate in a visible window, and performance on a discrete GPU.
- BullMQ on PostgreSQL under sustained load or across database restarts.
