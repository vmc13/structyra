# Structyra

**Your code is a world. Explore it.**

Structyra turns Git repositories into explorable 3D worlds where every building and line is traceable to a fact in the code.

> **Status: early preview.** You can analyse a public TypeScript, JavaScript or Python repository and explore it as a 3D city, running everything on your own computer. The public site analyses repositories of up to 3,000 code files in the browser. See [STATUS](docs/development/STATUS.md) for exactly what exists.

## Try it

Requires Node.js 24, pnpm 12, Git and Docker, which runs the database.

```sh
pnpm install
pnpm dev
```

Then open http://localhost:5173 and paste the address of a public GitHub repository. The analysis reads it without running, building or checking out its code.

To analyse without the database, run `pnpm analyze https://github.com/colinhacks/zod` and `pnpm --filter @structyra/web dev`, then open http://localhost:5173/local.

- Drag to rotate, right-drag to move, scroll to zoom.
- Click a building, or search for a file, to see its metrics, symbols and dependencies.
- Solid lines are verified dependencies. Dashed lines are inferred or ambiguous.

## What is planned for the first release

- Static analysis of TypeScript, JavaScript and Python, without ever running the analysed code.
- Dependencies labelled verified, inferred, ambiguous, unresolved or external, each with its source line.
- A deterministic 3D city, plus an equivalent 2D view.
- Source viewer, search, metrics and cycle detection.

Architecture simulation, challenges and a time machine follow later. See the [roadmap](docs/roadmap/ROADMAP.md).

## Development

```sh
pnpm build
pnpm test
pnpm test:integration # with DATABASE_URL set, for example to the address in dev.env
```

Other checks: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm check:boundaries`, `pnpm check:licenses`.

## Public site

`wrangler.jsonc` publishes a static showcase to Cloudflare with `npx wrangler deploy`. It runs `pnpm build:site`, which needs no server or database. See [ADR 0015](docs/adr/0015-static-showcase.md) and [ADR 0016](docs/adr/0016-analysis-in-the-browser.md).

## Documentation

[Vision](docs/product/VISION.md) · [Requirements](docs/product/PRD.md) · [Architecture](docs/architecture/ARCHITECTURE.md) · [Tech stack](docs/architecture/TECH_STACK.md) · [Decisions](docs/adr/) · [Benchmark](docs/research/BENCHMARK.md) · [Conventions](docs/development/CONVENTIONS.md)

## Contributing

Read the [conventions](docs/development/CONVENTIONS.md) and the [current status](docs/development/STATUS.md) first. Commits follow Conventional Commits.

## License

[MIT](LICENSE)
