# 0006. Stable city layout

Status: Accepted, 2026-12-22. Revised the same day after measuring both layouts.

## Context

Most city projects reviewed use squarified treemaps, which research describes as unstable. Some lay out every file that ever existed, which requires the full history. Explorer, Sandbox and Time Machine all need places that stay recognisable.

## Decision

Lay out each directory as a raised plate holding its own files and the plates of its subdirectories. Pack them in path order, each one as far back as it fits (a skyline packing). The gaps between plates are the streets, narrower at deeper levels. The target width of a plate grows in steps of 1.5 times, because a width that followed the area exactly would reflow the plate after any new file.

The first idea, streets with branches inspired by EvoStreets, was built and measured first. It wasted more ground and had worse outliers.

## Measurements

Built area is the share of the ground covered by buildings. Movement adds one file in each of 60 directories, one at a time, and takes the mean displacement of all other buildings as a share of the city diagonal.

| Repository | Files | Streets: built | Streets: moved p90 / worst | Blocks: built | Blocks: moved p90 / worst |
| ---------- | ----- | -------------- | -------------------------- | ------------- | ------------------------- |
| zustand    | 57    | 9%             | 2.5% / 3.0%                | 10%           | 10.1% / 10.1%             |
| zod        | 534   | 5%             | 30.8% / 48.9%              | 9%            | 2.3% / 11.5%              |
| excalidraw | 953   | 4%             | 0.2% / 5.3%                | 10%           | 0.9% / 5.8%               |
| vite       | 2,210 | 1%             | 0.2% / 5.3%                | 5%            | 5.4% / 11.2%              |

Median movement of the blocks layout is 1.22% for zustand and at most 0.20% for the others. Layout of 10,000 files took about 30 ms on the development laptop.

### Update: streets, trees and a choice of width

Streets now go all the way around each block, and files that are not code take ground as trees, so these numbers cannot be compared directly with the table above. A single estimated width sometimes left very large empty plates. Each plate now tries that width, the step below and the step above, and keeps the smallest perimeter.

| Repository | One width: built | One width: moved p90 / worst | Three widths: built | Three widths: moved p90 / worst |
| ---------- | ---------------- | ---------------------------- | ------------------- | ------------------------------- |
| zod        | 5.1%             | 1.1% / 23.8%                 | 7.9%                | 4.3% / 21.1%                    |
| vite       | 2.5%             | 4.6% / 9.9%                  | 3.7%                | 6.2% / 16.4%                    |

Cities are denser, but large changes move more. This makes reusing previous positions in Phase 06 more important.

## Consequences

- Denser, more compact cities that are easier to frame, with no very bad outlier in this sample.
- In exchange, typical large changes move more than streets did in zustand, excalidraw and vite. Phase 06 needs a stricter answer, such as reusing the previous positions.
- An ordered treemap was not measured. Squared footprints of a fixed meaning (symbols) do not fit a treemap, which needs area to fill the parent.
