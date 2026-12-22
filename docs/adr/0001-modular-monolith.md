# 0001. Modular monolith, packages created on demand

Status: Accepted, 2026-12-22

## Context

The brief defines three apps and eleven packages. Several have no content before phases 04 and 05.

## Decision

Keep shared tool configuration at the root instead of a `config` package. Keep the other proposed boundaries, but create each package in the phase that first needs it. Keep UI components in `apps/web/src/ui` until a second consumer exists. Run the API and worker as separate processes from one codebase.

## Consequences

No empty packages that look like features. Extracting the UI package later is a mechanical move. Dependency directions are enforced in CI.
