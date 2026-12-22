# 0006. Street-based stable city layout

Status: Accepted, 2026-12-22. Final choice after a Phase 02 spike.

## Context

Most city projects reviewed use squarified treemaps, which research describes as unstable. Some lay out every file that ever existed, which requires the full history. Explorer, Sandbox and Time Machine all need places that stay recognisable.

## Decision

Prefer a street layout inspired by EvoStreets: directories are streets, subdirectories branch from them and files are plots ordered by path. Compare it with an ordered treemap on the same repositories, measuring displacement of unchanged buildings after small changes, used area and legibility.

## Consequences

Stronger identity and orientation, probably with more empty space. If the spike favours the treemap, this ADR is superseded with the measurements.
