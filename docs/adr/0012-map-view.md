# 0012. The 2D view is a map of the same city

Status: Accepted, 2026-12-22.

## Context

The product needs an alternative to 3D that supports the same inspection tasks (PRD F10), for people without WebGL, with weaker hardware, or who use a keyboard or a screen reader.

## Decision

- The map shows the city from above, from the same `City` that the 3D scene draws. Places, colours, lines, search, inspector, source viewer and links are shared, so what someone learns in one view holds in the other.
- It is SVG, with one path for all files of a colour. Finding the file under the pointer is arithmetic, not one element for each file.
- A lens for lines of code replaces height, which a map cannot show. It is available in 3D as well.
- Arrow keys move to the nearest file in a direction, and the file and the meaning of its colour are announced.
- The 3D code loads only when it is used. Browsers without WebGL open the map.

## Consequences

- No new dependency and no second layout to keep stable.
- The requirement for a graph with paths and impact set (PRD F9) is separate and still open. It will need the missing graph metrics first.
- Lit windows have no equivalent. The lens for connections and the inspector give similar information.
