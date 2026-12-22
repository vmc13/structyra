# 0010. Parse hostile code in a restricted child process

Status: Accepted, 2026-12-22

## Context

Parsers read files written by strangers. A flaw in one, or a file that makes it use too much memory or never finish, must not affect the worker or its database credentials.

## Decision

- Each analysis starts one Node process with the permission model on. It can read only the program itself, and cannot write files, start programs or load native add-ons.
- It receives no environment variables, so it never sees the database address.
- The worker reads Git objects and sends one file at a time, waiting for each to be accepted. The process never touches the repository on disk.
- The worker validates the result like any other outside data, and kills the process when the time limit ends.
- `pnpm analyze` uses the same path.

## Consequences

Tests confirm that writing, starting programs, reading files outside the program and reading the environment all fail.

- Node 24 cannot block network access or cap WebAssembly memory with this model; only the JavaScript heap is limited, to 2 GB. Deployment needs a container with a memory limit and restricted outgoing traffic.
- Node describes its permission model as a safety net for trusted code, not a guarantee against malicious code. Here it is one layer: repository code is parsed and never executed.
