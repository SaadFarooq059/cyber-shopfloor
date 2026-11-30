# Factory v2: the cloud zone

Before and after screenshots of the cloud zone, from `node scripts/dev/cloud-shots.mjs <baseURL> <dir>`: the 3D view
and the 2D plan, the whole site (`overview`), with the Network layer on (`network`) and with the cloud area selected
(`cloud-zone`), in light and dark, at 1280×720 for both company models and at 375px for the first.

- `before/`: blue-grey sphere clusters that were clipped at the edge of the view, the services as loose boxes, and
  a skewed "05 CLOUD" floor sign in mid-air; on the plan, a dashed box with "Cloud" badges and long dashed lines.
- `after/`: one cloud pictogram (white with a black border in light mode, light grey with a yellow border in dark
  mode) above the back of the building, inside the default framing on a laptop and a phone. Each online service is
  a tile with an icon and a short name, the area's sign plate sits on its front edge, and a "Home & mobile" tile
  hangs beside it. Lines come up from the router to one entry point on the cloud, then run along it to each tile.
  The plan draws the same pictogram and tiles in the cloud area.

File names: `<company>-<view>-<what>-<width>-<theme>.png`.

What changed for any company: 0 to 10 or more services are laid out evenly, in one row (3D) or one or two rows
(plan, whichever fits the area best), with long names shortened on the tile and given in full on hover, focus,
selection and in the list. The unit tests in `tests/unit/cloud.test.ts` check tiles stay inside the cloud and lines
never cross a tile or the sign for 0 to 10 services, and that the default camera keeps the site and the cloud on
screen at laptop, square and phone shapes. The cloud floats very slowly only while Factory life is on (never with
reduced motion).

## Frame rate

`scripts/dev/perf3d.mjs` against the built site, Chromium headless, 1280×720, orbiting the camera (same method as
`../README.md`):

| Renderer | Quality | Draw calls per frame | Orbit fps | 95th percentile frame |
|---|---|---|---|---|
| GPU (vsync, 60 Hz cap) | High | 54 (46 before) | 55.6 (56.8 before) | 16.8 ms (16.8 before) |
| SwiftShader (CPU) | Auto (low) | 47 | 60.1 | 16.7 ms |
| SwiftShader (CPU) | High (forced) | 54 | 50.7 | 16.7 ms |

The cloud costs about eight draw calls more than the old sphere clusters (each tile is a plate and a face, plus
the body, its border, the sign and the home tile). Frames still land within the 60 Hz budget. As before, no
integrated laptop GPU was available, so that case isn't measured directly.
