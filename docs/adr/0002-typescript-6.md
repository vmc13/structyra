# 0002. Use TypeScript 6.0, not 7

Status: Accepted, 2026-12-22

## Context

TypeScript 7.1.2 is the latest release. It no longer exposes the classic Compiler API at its root, and typescript-eslint requires a version below 6.1. The analyzer needs `ts.resolveModuleName`, which was tested on 6.0.3.

## Decision

Pin TypeScript 6.0.3 for type checking, linting and analysis.

## Consequences

Slower type checking than the native compiler. Revisit when [typescript-eslint#10940](https://github.com/typescript-eslint/typescript-eslint/issues/10940) closes; module resolution stays behind the analyzer boundary to limit the migration.
