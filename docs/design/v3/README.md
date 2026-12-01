# Full screen, Awareness A7–A16, Danzell readiness sheet

Screenshots from `node scripts/dev/v3-shots.mjs <baseURL> docs/design/v3` against the built site.

## `fullscreen/`

- `factory-1280-light|dark`: the factory in full screen. The picture fills the screen; search, layers, legend,
  inspector and list are in the panel on the right; the mini-map moves to the bottom left.
- `factory-panel-hidden-1280-*`: the same with the panel hidden.
- `factory-375-expanded-light`: a phone without the Fullscreen API (as on iPhone Safari). The view expands to fill
  the window and the panel takes the lower half.
- `scenario-A10-1280-light`: a scenario played in full screen (the tailgater walking onto the shop floor), with the
  screens, impact and choices in the panel.
- `module-c-1280-light`: the Module C assessment in full screen.

## `scenarios/`

- `awareness-tracks-1280-light|dark`: the Awareness page grouped into four tracks, with "Beyond the handout" chips.
- `A7` to `A16` (1280, light): the opening screen of each new scenario; `A7-375-light`, the text message on a phone.

## `danzell/`

- `flags-1280-light|dark`: "Check these first": the automatic-fail and must-meet requirements, with the status of
  their checks.
- `A6-1280-light|dark`: section A6 of the built-in readiness sheet. Each check has its suggested status and why,
  evidence to gather, owner, target date, your status and notes.
- `check-375-light`: a check on a phone.
