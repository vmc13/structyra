# Design direction

Status: **direction approved** on 2026-12-22. To be validated with a real rendered prototype in Phase 02.

## Concept: the night survey

The city is an architect's scale model studied after dark, not a neon metropolis. Matte volumes, legible plots and restrained light. The interface behaves like a surveying instrument: thin, precise, quiet until asked. Light is information, so only selected, related or problematic elements emit it.

## Core tokens

| Token        | Value     | Use                               |
| ------------ | --------- | --------------------------------- |
| `ground`     | `#11191B` | World and app background          |
| `surface`    | `#1A2527` | Panels                            |
| `line`       | `#33444A` | Dividers, plot edges (decorative) |
| `text`       | `#ECE5D6` | Primary text                      |
| `text-muted` | `#A3ADA8` | Secondary text                    |
| `signal`     | `#E8B04A` | Selection and focus               |
| `flow`       | `#6FC2AE` | Dependencies                      |
| `alert`      | `#EE7F63` | Cycles and critical zones         |

Typography: Archivo for the interface, JetBrains Mono for code and figures, both self-hosted after checking their licences. Spacing uses a 4 px base. Radii are 2 to 4 px.

## Encoding rules

- Height is lines of code on a square-root scale. The legend states the scale and the inspector gives the exact number.
- Shape is lines of code in three steps: houses up to 60, blocks up to 400, towers above. Every shape ends exactly at the building height.
- Lit windows show how many files use this one, on a square root scale that is full at 30. Which windows are lit has no meaning. Windows go dark while an unrelated building is selected.
- Each tree is a file that is not code. Trees stand with the other files of their directory.
- Streets separate the blocks of a directory: its own files and each subdirectory. They are wider near the repository root. Pavements and lane markings carry no extra data.
- Footprint is the number of declared symbols, within fixed limits.
- Colour depends on the active lens, with one lens at a time and its legend always visible.
- Dependency status uses line style as well as colour: solid is verified, dashed is inferred, a fork is ambiguous, a broken stub is unresolved.
- Colour is never the only carrier of meaning.

## Scenery

The city stands in a valley with low hills, drawn with contour lines like a survey map, under a sky just after sunset. The scenery is the same for every repository, carries no data and never enters the city. The legend says so.

## Layout of the screen

The city fills the window. A slim top bar holds repository, snapshot and search. Lenses sit at the left edge. The inspector opens at the right only when something is selected. No permanent dashboards.

## Motion

Motion explains change: camera travel, construction on load, dependency tracing. `prefers-reduced-motion` replaces travel with cuts.

## Avoid

Gradients as decoration, glass panels, card grids, glow on everything, and numbers without a decision behind them.
