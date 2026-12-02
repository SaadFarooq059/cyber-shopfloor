# Factory v2: 3D factory and 2D floor plan

Before and after screenshots of the factory page, from `node scripts/dev/factory-shots.mjs <baseURL> <dir>`:
3D and 2D, the whole site (`overview`), every layer switched on (`layers-all`, after only: the layers panel is new)
and each area (`zone01`…), in light and dark, at 1280×800, plus the second company model and a 375px phone.

- `before/` — the factory before this work (commit 28d286b)
- `after/` — with layers, corridor cable routing, decluttered labels, the site round the building, new lighting and
  models, and the new tools

File names: `<company>-<view>-<what>-<width>-<theme>.png`.

## Frame rate

Measured with `scripts/dev/perf3d.mjs` against the built site (`npm run build && npx serve out`), Chromium headless,
1280×720, the factory page with progress seeded, orbiting the camera continuously.

| Build | Renderer | Quality | Draw calls per frame | Orbit fps | 95th percentile frame |
|---|---|---|---|---|---|
| Before | GPU (vsync, 60 Hz cap) | — | 29 | 58.5 | 16.8 ms |
| After | GPU (vsync, 60 Hz cap) | High | 46 | 56.8 | 16.8 ms |
| Before | SwiftShader (CPU) | — | 29 | 37.9 | 50.1 ms |
| After | SwiftShader (CPU) | Auto (low: software WebGL detected) | 39 | 48.6 | 33.4 ms |
| After | SwiftShader (CPU) | High (forced) | 46 | 39.2 | 33.4 ms |

What this shows and what it doesn't:

- On a GPU the new scene holds the 60 Hz cap (95% of frames within 16.8 ms), as the old one did. Draw calls rose
  from 29 to 46 (one instanced draw per model and prop type).
- No integrated-laptop GPU was available for these runs, so the "60 fps on integrated graphics" target is not
  measured directly. The headroom on the CPU renderer (well above 30 fps even at High) is the best indication here.
  Please confirm on a typical workshop laptop with `QUALITY=high node scripts/dev/perf3d.mjs <url> --gpu`.
- Software WebGL (no usable GPU) is detected and starts in Low quality (no environment lighting, contact shadows or
  filler props), so those machines are faster than before. Any device still drops to Low by itself if Factory life
  runs below about 30 fps (PerformanceMonitor).
- Numbers vary with machine load; the before and after rows were measured in the same session.

## First-load JavaScript

`node scripts/dev/size.mjs`: the factory page loads 175 KB of JavaScript first (gzipped), under the 200 KB budget.
three.js, the 3D scene, the 2D plan, the replay and the tour are loaded only when used.
