# 0013. A cyberpunk dusk, with traffic that means something

Status: Accepted, 2026-12-23. Replaces the "night survey" look approved the day before.

## Context

The owner asked for a cyberpunk city at dusk with lights, textures, moving cars and people. Our rule is that every visual element inside the city maps to a code fact.

## Decision

- Cars show dependencies between folders and people show functions and classes. `createTraffic` in `city-engine` decides how many, and counts only dependencies with exactly one known target.
- Neon carries the colour of the lens. Its halo is computed on the wall itself instead of with a bloom pass over the whole screen, which would cost more on integrated graphics and need another dependency.
- Textures are computed in the shaders. There are no image files to download or license.
- Movement is computed on the graphics card. Each block has its own ring of traffic on its half of the street, so cars never meet and no simulation is needed.
- The scene is redrawn 30 times a second while traffic moves, and only on demand when it is switched off.

## Consequences

- An open city now uses the graphics card all the time, which costs battery. The switch in the panel avoids it.
- Cars pass straight through junctions of nested streets, without traffic rules.
- Colours of the lenses are seen under tinted light and look slightly different from the legend.
