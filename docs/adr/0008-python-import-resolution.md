# 0008. Python import resolution from file names

Status: Accepted, 2026-12-22

## Context

Python finds modules through `sys.path`, which only exists while a program runs. Structyra never runs the analysed code and never installs its dependencies, so it cannot know that list.

## Decision

- Relative imports follow the language rules and are `verified`.
- Absolute imports that match a file are at best `inferred`. The search starts at the folder above the importer's outermost package, then the standard library, then every parent folder and its `src`, `lib` and `python` folders, together with other projects in the repository that hold a package with that name.
- More than one match is `ambiguous`, with every candidate listed.
- An import is `unresolved` when its first name is a package (with `__init__.py`) of the repository but the rest is missing. When nothing in the repository matches, it is `external`.
- `from a import b` points to `a/b.py` when that file exists, and to `a` otherwise.

## Consequences

Compared with CPython's own `ast` on Flask, Poetry and Django (3,477 files it could read), no import statement was missed. Names and positions of 49,690 symbols matched. 19 others differ only in their last line.

That comparison covers reading imports, not choosing their targets. Known gaps in choosing targets:

- Packages without `__init__.py` are followed file by file, but a missing module inside one is reported as `external`.
- Code that changes `sys.path`, and test fixtures that do so, appear as `external`.
- A name that is both a submodule and a value set in `__init__.py` counts as the submodule.
- Settings that declare other source folders, such as those in `pyproject.toml`, are not read.
