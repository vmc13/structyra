# Design direction

Status: **changed by the owner** on 2026-12-23, from a quiet scale model to a cyberpunk city at dusk (ADR 0013).

## Concept: the city at dusk

The last light of the day behind purple hills, dark concrete, neon edges and traffic below. The scene is dark rather than bright, so that light can carry information: neon has the colour of the lens, and windows show how much a file is used. The interface around it stays quiet, thin and precise.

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
- Neon edges and roofs have the colour of the active lens. Walls are dark so that it stands out.
- Cars are located dependencies between the files a street goes around and the rest of the repository: one for up to 5, and at most 6 on each street.
- People are functions and classes in the files directly in a folder: one for up to 10, and at most 6.
- Street lamps, paving, wall and roof textures, and the colours of cars, clothes and windows carry no data. The legend says so.
- Footprint is the number of declared symbols, within fixed limits.
- Colour depends on the active lens, with one lens at a time. Its legend is in the same panel.
- A second legend names everything on the screen, with a small drawing and what it stands for. It starts open on wide screens, can be collapsed, and moves beside the inspector, closed at first, or hides when there is no room.
- Dependency status uses line style as well as colour: solid is verified, dashed is inferred, a fork is ambiguous, a broken stub is unresolved.
- Colour is never the only carrier of meaning.

## Scenery

The city stands in a valley with low hills, drawn with contour lines like a survey map, under a red and purple sky just after sunset. The scenery is the same for every repository, carries no data and never enters the city. The legend says so.

## Layout of the screen

The city fills the window. A slim top bar holds repository, snapshot and search. Lenses sit at the left edge. The inspector opens at the right only when something is selected. No permanent dashboards.

## Motion

Motion explains change: camera travel, construction on load, dependency tracing. Traffic is the only motion that never ends, so it can be switched off, the choice is remembered, and `prefers-reduced-motion` starts with it off and replaces travel with cuts.

## Avoid

Gradients as decoration, glass panels, card grids, glow without a meaning, and numbers without a decision behind them.
