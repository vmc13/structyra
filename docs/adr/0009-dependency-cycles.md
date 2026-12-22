# 0009. What counts as a dependency cycle

Status: Accepted, 2026-12-22

## Context

Large repositories can hold a huge number of overlapping cycles, so listing each one is neither useful nor always possible. A cycle reported by mistake would also break the promise that every claim has evidence.

## Decision

- Report groups of files where every file reaches all the others (strongly connected components, Tarjan's algorithm, without recursion).
- For a selected file, show one shortest cycle through it, with the status and source line of each step.
- Leave out imports marked as type-only, because they disappear when the code runs, and ambiguous imports, because their target is a guess. Inferred imports count, and are drawn dashed.
- Compute cycles from the snapshot when it opens, so the snapshot format does not change.

## Consequences

Groups and shortest cycles matched an independent brute-force check on Flask, Poetry, Django, zod and vite: 60 groups and 478 files. Django, the slowest, took 12 ms.

- An import inside a function counts like any other, although authors often write it that way to avoid a problem when loading.
- A TypeScript import used only for types, without the `type` keyword, still counts.
- An import marked as inferred may be wrong, and so may a cycle that depends on it.
