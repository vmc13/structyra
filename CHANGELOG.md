# Changelog

Format based on [Keep a Changelog](https://keepachangelog.com/). This project will follow Semantic Versioning.

## [Unreleased]

### Added

- Initial product, architecture, research and roadmap documentation.
- Monorepo, quality checks and CI workflow.
- `@structyra/core` with repository path validation and deterministic ordering.
- `@structyra/git-integration` to read a GitHub commit safely, without a checkout.
- Static analysis of TypeScript and JavaScript: symbols, complexity and dependencies, each with its resolution status and source line.
- Static analysis of Python: symbols, complexity and imports. Imports that depend on `sys.path` are marked as inferred (ADR 0008).
- Import a public GitHub repository from the browser, at any branch, tag or commit, with live progress and clear errors. Commits analysed before open at once.
- API, PostgreSQL database and job queue. `pnpm dev` starts all of them, and now needs Docker.
- Source viewer: read any code file at the analysed commit, with the lines that use other modules marked. Symbols and dependencies open it at their line.
- Links that restore the selected file, the lens and the open code, with a button to copy them.
- 2D map of the same city, for the keyboard, small devices and browsers without WebGL (ADR 0012), and a lens for lines of code.
- Moving cars and people: dependencies between folders, and functions and classes. They can be switched off.
- A legend with drawings that says what buildings, streets, trees, cars and everything else stand for, in 3D and on the map.
- The interface is in English and Brazilian Portuguese. It starts in the language of the browser, and a button changes it.
- Detective mode: up to five missions about each repository, with hints, stars, the proof in the code, an optional fog and progress saved in the browser (ADR 0014).
- The public site analyses any public GitHub repository of a moderate size in the browser (ADR 0016).
- A layout for phones, with the mission and the selected file at the bottom and the city in view.
- A static public site with cities analysed in advance, ready for Cloudflare (ADR 0015).
- `pnpm analyze <url>` to analyse a public GitHub repository into a local snapshot.
- First 3D city (`pnpm dev`): buildings, districts, camera, search, selection, dependency lines, a file inspector, and lenses for language, complexity and connections.
- Buildings look like houses, blocks and towers according to their lines of code, and their lit windows show how many files use them.
- Streets with pavements and lane markings between directories, and a tree for each file that is not code. Trees can be found, selected and opened on GitHub.
- Dependency cycles: a lens that marks the files in a cycle, a list of every group, and the shortest cycle through the selected file with the line of each import (ADR 0009).
- Scenery around the city: hills with contour lines, a sky after sunset and stars.

### Changed

- The city has a cyberpunk look at dusk, with neon in the colour of the lens and textured walls, roofs and streets (ADR 0013).
- The 3D code is downloaded only when it is used.
- The city made by `pnpm analyze` is now at `/local`.
- Files are parsed in a separate process that cannot write files, start programs or see settings (ADR 0010).
- The panel with the lenses and the legend can be collapsed, and stays that way after reloading.
- The snapshot lists the files that are not code (schema version 2). Snapshots made before need a new `pnpm analyze`.
- Plates try three widths and keep the most compact one, which reduces empty ground.

### Fixed

- The project now uses pnpm 12.10.0, which fixes a critical vulnerability in the package manager (GHSA-jg5c-8mvg-5wph).
- The licence check looked only at the workspace root, which has no production packages. It now covers every package and fails when it finds none.
