# Conventions

- **Language**: English everywhere in the repository. User-facing strings live in `apps/web/src/messages/`, one file for each language, and the compiler rejects a text missing from one of them.
- **TypeScript**: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`. Explicit types on public exports. `any` needs a comment explaining why.
- **Files**: `kebab-case.ts`; React components in `PascalCase.tsx`. Tests sit beside the source as `*.test.ts`. End-to-end tests live in `tests/`, controlled repositories in `fixtures/`.
- **Validation**: Zod at HTTP, queue, environment and stored-document boundaries. Inner code trusts its types.
- **Errors**: expected failures have a stable code and a safe message. Unexpected failures are logged with context and returned without internals.
- **Abstractions**: add an interface when there is a second implementation or a real test seam, not before.
- **Commits**: Conventional Commits, small and focused. Semantic Versioning for releases.
- **Branches**: short-lived, merged through pull requests with green CI.
- **Tests**: every analyzer bug gets a fixture before the fix. Changing expected analyzer or layout output requires bumping its version.
- **Dependencies**: justify new ones in the pull request, check the licence, commit the lockfile.
- **ADRs**: numbered, short, with Context, Decision and Consequences. Supersede instead of rewriting.
