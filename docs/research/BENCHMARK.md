# Benchmark

Researched 2026-12-22 from public pages, READMEs and search summaries. No product was installed or run, and papers were not read in full. "Not stated" means the page read did not say; it does not prove absence.

## Main finding

**"A repository as a 3D city" is no longer a differentiator.** Several open source projects already do it, some with dependencies, timelines and quests. Structyra has to win on analysis trustworthiness, architectural simulation and visual quality.

## Direct competitors (repository to city)

| Project                                                                     | License    | Dependencies                            | Layout                                            | Game / what-if                             | History               |
| --------------------------------------------------------------------------- | ---------- | --------------------------------------- | ------------------------------------------------- | ------------------------------------------ | --------------------- |
| [Abolfazlrwm/code-city](https://github.com/Abolfazlrwm/code-city)           | MIT        | Regex: JS/TS, Python, C/C++, Go         | Nested squarified treemap                         | Quests with hints / what-if not stated     | Yes, sampled          |
| [YasiruHarinda/codecity](https://github.com/YasiruHarinda/codecity)         | Not stated | Regex: JS/TS, Python, C#; cycles in red | Treemap over every file that ever existed         | Not stated                                 | Yes, about 30 samples |
| [thalida/codecity](https://github.com/thalida/codecity)                     | AGPL-3.0   | Not stated                              | Directories as streets                            | Not stated                                 | Yes, per commit       |
| [maximalcode/git-city](https://github.com/maximalcode/git-city)             | MIT        | Not stated                              | Treemap over every file that ever existed         | Rehearses Git operations, not architecture | Yes                   |
| [synthalorian/git-cityscape](https://github.com/synthalorian/git-cityscape) | MIT        | Not stated                              | Squarified treemap, computed once; 2D canvas view | Not stated                                 | Yes                   |
| [Manavarya09/code-city](https://github.com/Manavarya09/code-city)           | MIT        | Shown as roads, method not stated       | Treemap                                           | Not stated                                 | Listed as an idea     |

These projects had between 0 and 10 GitHub stars when read. The concept is active, but none has broad adoption yet.

## Established tools

| Tool                                                                                                                         | Strength                                                                                                       | Gap Structyra can address                                                                   |
| ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| [CodeCharta](https://github.com/MaibornWolff/codecharta) (BSD-3-Clause)                                                      | Mature: about 20 languages, configurable area/height/colour, dependency view, cycles, version compare, CI gate | Two-step CLI-then-viewer flow, needs Java and Node; no game layer or move simulation stated |
| [dep-tree](https://github.com/gabotechs/dep-tree) (MIT)                                                                      | 3D force-directed graph, dependency rules in CI                                                                | No city, history or simulation stated                                                       |
| [GitDiagram](https://github.com/ahmedkhaleel2004/gitdiagram) (reported MIT)                                                  | Zero-friction entry by URL                                                                                     | LLM-generated from tree and README, not from parsed dependencies                            |
| [Gource](https://github.com/acaudwell/Gource) (GPL-3.0)                                                                      | Compelling history playback, video export                                                                      | Shows activity, not architecture                                                            |
| [SciTools Understand](https://docs.scitools.com/help/getting-started/what-is-understand.html) (commercial)                   | Deep multi-language analysis, metrics and graphs                                                               | Expert desktop tool                                                                         |
| [Structure101](https://docs.sonarsource.com/structure101/java/studio6/content/restructure101/lsm), now at Sonar (commercial) | Levelized structure map; items can be moved and dependencies re-levelized                                      | Closest precedent for Sandbox; not an open web tool                                         |
| [SonarQube architecture](https://docs.sonarsource.com/sonarqube-server/architecture)                                         | Intended architecture and deviations                                                                           | Governance rather than exploration                                                          |
| [Lattix](https://dsmweb.org/lattix/) (commercial)                                                                            | Dependency matrix, what-if editing, design rules                                                               | Dense for newcomers                                                                         |

## Academic evidence

- [Wettel, Lanza, Robbes, ICSE 2011](https://2011.icse-conferences.org/content/software-systems-cities-controlled-experiment.html): a controlled experiment with 41 participants reports a significant gain in correctness and lower completion time with CodeCity. The metaphor is defensible.
- [VISSOFT 2018 treemap comparison](https://webspace.science.uu.nl/~telea001/uploads/PAPERS/VISSOFT18/paper.pdf): squarified treemaps are not particularly stable; small input changes can cause large layout changes.
- [Steinbrückner](https://www.ifi.uzh.ch/dam/jcr:ffffffff-ce15-4fae-0000-00007b969ed5/16_frank_steinbrueckner.pdf): street-based EvoStreets layouts compared favourably on most stability measures.
- [Pfahler et al., VISSOFT 2020](https://conferences.computer.org/icsme/pdfs/VISSOFT2020-21GoJXGHj7IxcVsXivi2jW/991400a022/991400a022.pdf): proposes a history-resistant layout because cities moved around over time.
- [GitHub gamification natural experiment](https://arxiv.org/pdf/2006.02371): gamification can steer developers in unexpected and unwanted directions. Scoring must resist metric chasing.

## City-building games

[Cities: Skylines info views](https://admin-forum.paradoxplaza.com/forum/developer-diary/cities-skylines-dev-diary-9-info-views.833752/post-18849702) recolour one city by topic instead of opening dashboards. We adopt the principle: **one stable city, many lenses**. No interface or asset is copied.

## Opportunities, by expected value

1. **Honest dependencies.** Real parsing plus an explicit status per edge. None of the direct competitors read states a per-dependency status.
2. **Architecture simulation in the city.** Found in commercial tools, not stated by any open source city read.
3. **Stable places.** Developers can only learn a city that stays put.
4. **Zero friction.** Paste a URL, get a world and a shareable link.
5. **Equivalent 2D view** for weaker hardware and accessibility.
