# MOTION LAB 1.5 — Interactive Theme Morph

A GitHub Pages-ready, dependency-free creative playground with four operational browser engines:

1. Kinetic Type
2. Particle World
3. Poster Machine
4. Algorithm Arena

## Themes

**BLACK MODE** keeps the previous minimal grid and grayscale animated cards.

**WHITE MODE (desktop, >= 850px)** matches the provided photoreal train-window design at its native 1448 × 1086 layout. It uses the generated scene image for the brushed-metal frame, real-looking gasket, fasteners, sunlight, upholstery, glass reflection, mountains, and field. Four separately cropped feature card images sit in their exact reference positions and move using the custom spring physics. Native HTML hotspots operate the navigation, theme toggle, get-started action, email demo input, and all four engine links.

**WHITE MODE (mobile)** uses a responsive, accessible HTML layout with a crop from the same scenic artwork and a restyled metal frame rather than shrinking the desktop scene into unreadable text.

Theme selection is stored locally when browser storage is available. No server or login is needed for the main tools.

## Run

Open `index.html` directly, or run:

```bash
python -m http.server 8000
```

Then navigate to `http://localhost:8000/`.

The built JavaScript is `js/app.bundle.js`. If you modify the source JavaScript in `js/`, rebuild the bundle using:

```bash
python scripts/build.py
```

## Deploy to GitHub Pages

Upload the contents of this `motion-lab` directory to the root of a repository and enable GitHub Pages → GitHub Actions. The workflow in `.github/workflows/pages.yml` deploys all static site assets. No API keys or server environment variables are necessary.

## Verified

- 75 algorithm unit tests passed (`node --test tests/algorithms.test.mjs`).
- Desktop Chromium: reference image loaded, four separate card images loaded, all four real workspaces opened, successful return transitions, spring hover and active state, navigation info dialog, theme switch, PNG download and zero page-level runtime errors (`python tests/reference_qa.py`).
- 390px mobile screenshot: no horizontal overflow.
- At the native 1448 × 1086 screenshot size, normalized image RMSE against the target composition was ~0.0134, with the intentional BLACK MODE button and interactive artwork layers contributing to the small difference. This is a pixel-level image comparison, not a general browser compatibility score.

## Reliability and verification

See [QA_REPORT.md](QA_REPORT.md) for the full correction log, 75 Node tests, 29 browser checks, 10 regression checks and unverified areas.

## Important limitations

- The cinematic appearance is **raster-backed** to preserve the exact material appearance. It is not physically modeled 3D train geometry. Text baked into the reference scene is part of that image; actual interactive controls sit above the corresponding positions. The site remains genuinely navigable and usable.
- The `Join Waitlist` button is a **visual demonstration only**. No email is submitted or collected. Clicking it explains this and directs users to the real tools.
- Native desktop reference image layout is proportionally scaled. Mobile uses a different, more usable arrangement, rather than promising pixel-identical rendering at every aspect ratio.
- Some advanced subfeatures of the original very large engineering prompt are still outside this iteration; see `FEATURE_STATUS.md`.

## Source and licensing

The photoreal background and card material images were generated for this project in this conversation, and do not require external asset servers. No third-party web imagery was copied.

## Current release notes — 1.4

This release improves algorithm playback, multi-emitter particle physics, paint brush behavior, graph editing, canvas/export cleanup, local project storage fallback, and animation timing. Existing dark card gallery and pixel-aligned white scenic homepage remain available.

## Current release notes — 1.5

### What changed

The home theme toggle is now a **real shared-element animation**, not a sudden page swap. Switching **Black → White** sends all four dark cards downward into the white material-gallery card slots using delta-time spring physics, while their live grayscale Canvas artwork dissolves into the pearlescent white card materials. The cinematic train-window backdrop reveals underneath. Switching **White → Black** reverses the motion and the artwork change.

- **4 independent spring-driven card morphs** (staggered by 48 ms).
- **Grayscale Canvas → pearlescent source image crossfade** per card; reverse transition supported.
- **Background scene crossfade** with a soft light/dark radial wash.
- **No duplicate stationary destination cards during transitions.**
- **Subtle cursor-tracked glass glint** in the full-size white scene.
- **Theme persistence** remains unchanged.
- **Reduced motion** skips transitions immediately.
- **Mobile support** uses the responsive light-mode cards instead of shrinking desktop pixel art.
- **Workspace chrome** also switches with restrained color transitions.

### How to test

At the homepage click **WHITE MODE** (top-right). Watch cards move downward and change artwork while the train scene appears. Click **BLACK MODE** in the white window to reverse. Click any card to enter the existing engine; use **ALL WORKSPACES** to return.

Recommended checks (Chromium with Playwright installed):

```bash
node --test tests/algorithms.test.mjs
python tests/theme_transition_qa.py
```

The site itself remains self-contained: no third-party fonts, script CDNs, or network APIs are required.

## Current release notes — 1.6: Black Chrome Materials & Responsive Interactions

The original black gallery symbols were replaced with **four black-chrome versions of the white gallery's icon forms**. The new assets are bundled locally in `assets/dark/` and require no network requests. Each object has transparent edges and its own card image layer.

### New visual interactions

- Pointer-sensitive **3D icon tilt**, floating animation, specular hotspot, and deeper hover shadows on each black card.
- Pointer-sensitive **dark grid spotlight**, with a subtle click ripple when clicking unused background space.
- The original **four-card spring transfer between Black and White modes** now morphs between dark-metal and pearl-white versions of the *same visual forms*.
- Black home logo replays a gentle card pulse; LOCAL / LIVE opens a true information dialog.
- A clickable desktop white-brand area, real reference navigation hotspots, card hover and glass glint are preserved.
- White's photographic reference is unchanged at rest; its material fidelity comes from the locally bundled image.
- Tool inspector groups now expand/collapse while preserving live sliders, selectors and editor buttons.
- Clicking the workspace save-status label opens the existing project library.

### Keyboard controls

- `1` / `2` / `3` / `4`: open a tool from the home page
- `T`: switch between Black and White mode (unless editing a text field)
- `Esc`: return from a workspace to the home page
- `R`: pulse home cards; restart the current simulation when inside a workspace
- `Ctrl/Cmd+S`: save while in a workspace

The main creative tools remain functional as before. Decorative items are pointer-reactive, rather than misleading pretend buttons.

### 1.6 verification

- `node --test tests/algorithms.test.mjs`: 75 passed, 0 failed.
- `python tests/interactive_v16.py`: 4 black-chrome icon files loaded, original dark Canvas art hidden, 3D tilt, background ripple, status dialog, home-brand pulse, dual-theme material morph, white navigation and 4 card links, functional PNG download, inspector accordion, keyboard shortcuts, both 390px mobile themes, no horizontal overflow, and 0 runtime exceptions.
- Desktop and mobile screenshots produced from Chromium and saved as part of the development validation.

**Remaining limitations:** The source hero is still raster-backed for pixel accuracy; the waitlist is a clearly identified demo without a server; full original engineering scope and production-origin browser testing are not claimed complete. GitHub Pages deployment must still be checked after upload.


## Version 1.7 — Minimal theme mastheads (Nov 19, 2026)

Both homepage themes now reserve their top bar for **MOTION LAB** and the accessible **BLACK MODE / WHITE MODE** switch. Removed the dark-header status/meta links and the white-header link pill and decorative Get Started control. The reference-scene link pill was originally embedded in the supplied image, so a small sky-texture display layer replaces that area without disturbing the metallic window and landscape. The central hero content, four interactive cards, and all four workspace tools are unchanged.

Desktop and mobile verification screenshots are provided separately. Run `npm test` for algorithm tests.
