# 0005. Read Git objects without a checkout

Status: Accepted, 2026-12-22

## Context

Archives and working trees place attacker-controlled paths and symlinks on disk. Archives also provide no history for Time Machine.

## Decision

Fetch a single commit into a bare repository with depth 1 and a blob size filter. List files with `git ls-tree` and read contents with `git cat-file --batch`. Disable hooks, submodules, credential prompts, lazy fetching and non-HTTPS protocols, and ignore system and global configuration.

## Consequences

Repository paths stay data, which removes most traversal and symlink risks, and Phase 06 can reuse the same reader. Requires a current Git version. Not tested yet: it is the first Phase 01 spike.
