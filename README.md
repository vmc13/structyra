# Structyra

**Your code is a world. Explore it.**

Structyra will turn Git repositories into explorable 3D worlds where every building and road is traceable to a fact in the code.

> **Status: foundation.** There is no usable application yet. This repository currently contains the research, the architecture and the development pipeline. See [STATUS](docs/development/STATUS.md) for exactly what exists.

## What is planned for the first release

- Import a public GitHub repository by URL.
- Static analysis of TypeScript, JavaScript and Python, without ever running the analysed code.
- Dependencies labelled verified, inferred, ambiguous, unresolved or external, each with its source line.
- A deterministic 3D city, plus an equivalent 2D view.
- Source viewer, search, metrics, dependency graph and cycle detection.

Architecture simulation, challenges and a time machine follow later. See the [roadmap](docs/roadmap/ROADMAP.md).

## Development

Requires Node.js 24 and pnpm 12.

```sh
pnpm install
pnpm build
pnpm test
```

Other checks: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm check:boundaries`, `pnpm check:licenses`.

## Documentation

[Vision](docs/product/VISION.md) · [Requirements](docs/product/PRD.md) · [Architecture](docs/architecture/ARCHITECTURE.md) · [Tech stack](docs/architecture/TECH_STACK.md) · [Decisions](docs/adr/) · [Benchmark](docs/research/BENCHMARK.md) · [Conventions](docs/development/CONVENTIONS.md)

## Contributing

Read the [conventions](docs/development/CONVENTIONS.md) and the [current status](docs/development/STATUS.md) first. Commits follow Conventional Commits.

## License

[MIT](LICENSE)
