# 0016. The public site analyses repositories in the browser

Status: Accepted, 2026-12-24. Changes the consequence of [0015](0015-static-showcase.md) that visitors cannot import repositories.

## Context

People who opened the public site wanted to paste the address of their own repository. The analyzer needs very little from Node.js, and GitHub lets every website read public repositories through its API and `raw.githubusercontent.com`.

## Decision

- `apps/web/src/browser-analysis` reads a commit from GitHub and runs `@structyra/analyzer` in a Web Worker. The page `/github/<owner>/<name>` starts it, and the address then gets the commit, so that a shared link shows the same city.
- The analyzer is the same code as on the server. Vite replaces `node:path` and `node:module` with small versions. For Flask, httpx and zod the snapshots were identical to those of the server.
- This folder is the only part of the web app that may import the analyzer and the parser of GitHub addresses. A boundary rule checks it.
- The code is parsed and never executed. The worker has no access to the page, stops after three minutes, and its result is validated like any other snapshot. Requests carry no credentials or referrer.
- Limits: 3,000 different files with content that matters, 40 MB in total, and 1 MB for each file. An incomplete list of files is refused, because its city would look complete.

Rejected: passing the archive of the repository through a Cloudflare Worker. It needs one request instead of many, but `export-ignore` silently removes files from archives, and the Worker would be an open door to GitHub.

## Consequences

- GitHub allows 60 API requests an hour for each address without an account. Each analysis uses two, or one when the link has the commit. The error message explains the limit.
- Every visit analyses again. Results are not stored.
- The worker is about 3.7 MB before compression, mostly the TypeScript compiler. It is only downloaded for an analysis.
- The full version still uses the server, which has higher limits.
