# 0005. Read Git objects without a checkout

Status: Accepted, 2026-12-22

## Context

Archives and working trees place attacker-controlled paths and symlinks on disk. Archives also provide no history for Time Machine.

## Decision

Fetch a single commit into a bare repository with depth 1 and a blob size filter. List files with `git ls-tree` and read contents with `git cat-file --batch`. Disable hooks, submodules, credential prompts, lazy fetching and non-HTTPS protocols, and ignore system and global configuration.

## Spike result, 2026-12-22

Implemented in `@structyra/git-integration` and tested with hostile repositories: `..` paths, invalid UTF-8, symlinks, submodules, configured hooks, a tree that expands to ten billion files, oversized blobs and repositories. Against GitHub, one run each: zod (748 entries) took 4.4 s, jest (3,637) 10.7 s and django (6,770) 5.7 s, including reading every JavaScript, TypeScript and Python file. A second run, with the full test suites running at the same time, took about 16 s for each, so treat these as rough figures.

## Consequences

Repository paths stay data, which removes most traversal and symlink risks, and Phase 06 can reuse the same reader. Tested with Git 2.39 and 2.55; Git 2.39 aborts on filtered files unless the remote is removed from the store's configuration after fetching, which the reader does.
