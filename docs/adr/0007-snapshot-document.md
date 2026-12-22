# 0007. Store each analysis as one immutable document

Status: Accepted, 2026-12-22

## Context

The client needs the complete graph to draw a city. Normalising files, symbols and edges would create many rows per snapshot that are always read together.

## Decision

Store metadata relationally and the analysis as one versioned, compressed document keyed by repository, commit SHA and analyzer version. Do not store source code.

## Consequences

Simple writes, reads and HTTP caching. SQL cannot query individual edges. Normalise when Time Machine or cross-repository queries need it. The source viewer depends on GitHub availability.
