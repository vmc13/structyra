# 0011. Read source from GitHub in the browser, and show it with CodeMirror

Status: Accepted, 2026-12-22. Replaces the planned source endpoint and Monaco.

## Context

The first plan had the API fetch source from GitHub and Monaco show it. Two facts changed that:

- `raw.githubusercontent.com` lets any website read public files, so the browser can ask for the exact commit itself.
- Monaco 0.58 depends on DOMPurify 3.4.17, which has a high severity advisory, and no newer Monaco exists. Our CI rejects that.

## Decision

- The browser reads one file at a time from GitHub, at the analysed commit, without credentials or referrer. Structyra still stores no source code.
- CodeMirror 6 shows it, read only, in a chunk that loads when the viewer first opens (208 kB compressed).

## Consequences

One endpoint less to protect and rate limit, and the viewer also works at `/local` without the API.

- GitHub sees the address of the person reading a file, as it does when they follow a link there.
- A Content Security Policy must allow connections to `raw.githubusercontent.com`.
- When a repository disappears, the city still works and the viewer says that the file is missing.
- Private repositories would need the API after all.
- PHP, and languages without a CodeMirror mode here, are shown without colours.
