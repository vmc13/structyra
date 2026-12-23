# 0014. Detective mode before the simulation

Status: Accepted, 2026-12-23.

## Context

The roadmap put the game after the simulation. The owner asked how to make the project a game and approved starting with missions that only need the analysis we already have. Research on GitHub showed that games can push people towards unwanted behaviour, so scoring must not reward volume.

## Decision

- `game-engine` makes up to five missions from one snapshot: the longest file, the most used file, the file that links two others, the files affected by another one, and a dependency cycle.
- A question is asked only when its answer is certain. Only references with one located target count, and a question is dropped when an ambiguous reference could change the answer.
- People explore freely. Only the answer button counts, so looking around never costs anything.
- A mission is worth three stars. Each hint and each different wrong answer costs one, and seeing the answer costs all. Trying every building earns nothing. Solving every mission without seeing an answer gives the title of city guide.
- Every solved mission explains why it matters and links to lines of the code that prove it.
- Nothing measures people: no points for commits or lines, and no ranking.
- Fog is optional. It darkens the folders where no file was selected yet, and never hides what the selected file is connected to.
- Progress is kept in the browser for each commit and analyzer version. No account or server is needed.

## Consequences

- The first version asked for a route of several steps between two files. The owner found it confusing the same day, because nothing on the screen told which step was right. The question about the bridge replaced it, since the lines of both files are enough to deduce the answer.
- `GAME_VERSION` must change when the same snapshot would give other missions. Saved games of the old version are then ignored.
- The missions of a city do not change, so playing again repeats them.
- A missing or unresolved import can hide an affected file. The explanation says that it covers located dependencies.
