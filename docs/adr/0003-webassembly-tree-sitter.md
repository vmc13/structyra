# 0003. Tree-sitter through WebAssembly

Status: Accepted, 2026-12-22

## Context

The native TypeScript, JavaScript and Python grammars declare incompatible Tree-sitter core versions. Native bindings also run C code on hostile input inside the Node process and need per-platform builds.

## Decision

Use `web-tree-sitter` with the `.wasm` files shipped in the grammar packages. Use the TypeScript Compiler API only for JavaScript and TypeScript module resolution.

## Consequences

One parser on every platform and an extra isolation layer. Native bindings may be faster, which was not measured; about 3.7 MB/s per thread is enough for the MVP limits.
