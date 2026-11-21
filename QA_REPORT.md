# MOTION LAB 1.10 — QA Report

## Scope

Apply locally bundled official D2Coding v1.4.0 Regular and Bold to the interface and new artwork. Both WOFF2 files and assets/fonts/OFL.txt are included under SIL OFL 1.1. Existing artwork keeps its selected font. PNG/JPG export waits for font loading.

The compact top bar, larger canvas, grouped controls, mobile Settings/Canvas return, and four existing engines remain. Earlier fixes for poster restart, pointer cleanup, failed image uploads, project dialogs, focus restoration, background animation, and repeated recording starts are retained.

The homepage retains its cards and theme switch. Its decorative bottom and footer markup was removed, including FOUR SPACES. ONE LAB., CLICK A CARD TO EXPLORE ↗, MOTION LAB ©2026, EXPERIMENT / CREATE / EXPORT, and MADE FOR THE CURIOUS.

Dark homepage, card, and editor interface surfaces use CSS charcoal gradients. The editor telemetry footer was removed. Kinetic glyph layout now fits narrow canvases automatically.

## Automated checks

npm test on the final rebuilt revision: **86 passed, 0 failed**.

- 75 original algorithm tests.
- Six lifecycle regressions cover poster/grid interaction cleanup, pointer capture release, safe cleanup without capture, poster regeneration with undo, simulation reset, and algorithm playback restart.
- Five responsive Kinetic glyph layout tests.

The final JavaScript bundle was rebuilt with python scripts/build.py, which explicitly uses UTF-8 for cross-platform reads and writes. Legacy Python UI scripts in tests/ refer to older interfaces and were not run for this revision.

## Latest Chromium browser checks

Browser automation loaded this revision over actual local HTTP and exercised UI controls. Both D2Coding font faces loaded successfully; visible text-bearing UI elements used D2Coding in the checked flows.

- Dark and light themes: enter and return from all four gallery cards at 1440px.
- Kinetic Type: default D2Coding, Korean text editing, preset change, and PNG download with a valid PNG signature.
- Particle World: fountain preset and add emitter. The Kinetic canvas was transferred into a poster image layer.
- Poster Machine: regenerate, change style, confirm default D2Coding, edit a two-line Korean and English title, and download JPG with a valid JPEG signature.
- Algorithm Arena: Sorting, Graph, Grid, and Data Structures categories; insert a value and manually step with playback paused.
- Projects: choose Georgia for existing artwork, save, rename, duplicate, confirm deletion of the copy, reload, and reopen. The chosen font remained Georgia.
- JSON export and import preserved the artwork font; switching the current artwork back to D2Coding remained available.
- Widths 320, 390, 760, 768, and 1024px: all four editors stayed within the viewport. At 760px and below, Settings/Canvas navigation and inspector fonts were checked. Desktop checks used 1440px.
- After warm-up, 32 workspace switches produced the same counts following garbage collection and two animation frames: 761 DOM nodes and 122 event listeners at both checkpoints.

The completed local run checked for page exceptions and failed runtime resource responses. These checks do not establish live publication.

## Deployment

The public GitHub Pages configuration uses **Deploy from a branch → main → /(root)**. The repository root must contain index.html and the local font assets/license. Verify the live URL separately after deployment.

## Limits

Live GitHub Pages publication, Safari, Firefox, and long-duration memory/GPU behavior are outside these local checks. The tests cover representative flows; they do not prove every combination of settings or the absence of all leaks. Browser storage preferences can affect local project persistence. No paid service, CDN, or remote runtime dependency is used.
