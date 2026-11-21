# MOTION LAB 1.10 — Feature Status

## Interface

- One workspace top bar with workspace selection, Projects, Save, Export, and More.
- Larger canvas, compact inspector, D2Coding typography, and 14px control labels.
- First two inspector sections open initially; advanced sections remain expandable.
- At widths up to 760px, Settings opens the inline inspector; its sticky header includes a Canvas return button.
- Existing four-card homepage and dark/light themes retained.
- Decorative homepage bottom text, exploration hint, and footer removed.
- CSS charcoal gradients on dark homepage, card, and editor interface surfaces.
- Editor telemetry footer removed.

## Fonts

- Official D2Coding v1.4.0 Regular and Bold are bundled locally as WOFF2 under SIL OFL 1.1; the license is assets/fonts/OFL.txt.
- Interface text and new Kinetic/Poster artwork default to D2Coding.
- Existing artwork retains its saved font selection through save/load and JSON import/export.
- PNG/JPG export waits for font loading; no remote font service is required.

## Engines and projects

- Kinetic Type: editable text, layers, and all 12 motion presets.
- Particle World: all 12 presets, brushes, forces, appearance, and emitter controls.
- Poster Machine: all 15 styles, editable layers, image uploads, generation locks, and PNG/JPG export.
- Algorithm Arena: existing sorting, graph, grid pathfinding, and data structure variants.
- Local project save/open/rename/copy/delete, JSON import/export, recording, and canvas-to-poster transfer retained.
- All runtime assets are local. No paid service, remote API, CDN, or runtime dependency is required.

## Reliability changes

- Poster restart now regenerates rather than calling a missing reset method.
- Workspace exits end pointer interactions and release pointer capture.
- Uploaded poster images are decoded before insertion; failed images are skipped during drawing.
- HTML dialogs replace browser prompt/confirm flows.
- Control refreshes restore keyboard focus.
- Background tabs pause animation frames; repeated recording starts are guarded.
- Kinetic glyph layout automatically fits narrow canvases.

## Verification status

- Final runtime bundle rebuilt; **86/86 automated tests passed**: 75 original algorithm tests, six workspace lifecycle regressions, and five responsive Kinetic glyph layout tests.
- Latest Chromium checks loaded both font weights and verified visible UI text in both themes and all four engines.
- Responsive flows covered 320, 390, 760, 768, 1024, and 1440px widths, including mobile Settings/Canvas navigation, without horizontal overflow in tested workspaces.
- Korean text, preset changes, emitters, poster regeneration/JPG export, algorithm categories/manual stepping, project save/rename/copy/delete/reload, font preservation, JSON import/export, PNG export, and canvas-to-poster transfer were checked.
- A short 32-switch diagnostic sampled DOM counters after Chromium garbage collection. This is not a long-duration heap/memory test.
- Public GitHub Pages instructions use built-in branch deployment from main and /(root). Publication must be verified separately.
- Safari/Firefox and long-duration memory testing remain unverified. Existing advanced features are retained; this release does not complete every item from the original broad feature specification.
