# Changelog

Format based on [Keep a Changelog](https://keepachangelog.com/). This project will follow Semantic Versioning.

## [Unreleased]

### Added

- Initial product, architecture, research and roadmap documentation.
- Monorepo, quality checks and CI workflow.
- `@structyra/core` with repository path validation and deterministic ordering.
- `@structyra/git-integration` to read a GitHub commit safely, without a checkout.
- Static analysis of TypeScript and JavaScript: symbols, complexity and dependencies, each with its resolution status and source line.
- `pnpm analyze <url>` to analyse a public GitHub repository into a local snapshot.
- First 3D city (`pnpm dev`): buildings, districts, camera, search, selection, dependency lines, a file inspector, and lenses for language, complexity and connections.
- Buildings look like houses, blocks and towers according to their lines of code, and their lit windows show how many files use them.
- Streets with pavements and lane markings between directories, and a tree for each file that is not code. Trees can be found, selected and opened on GitHub.
- Scenery around the city: hills with contour lines, a sky after sunset and stars.

### Changed

- The snapshot lists the files that are not code (schema version 2). Snapshots made before need a new `pnpm analyze`.
- Plates try three widths and keep the most compact one, which reduces empty ground.

### Fixed

- The licence check looked only at the workspace root, which has no production packages. It now covers every package and fails when it finds none.
