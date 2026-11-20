# MOTION LAB 1.4 — Quality Assurance & Improvement Report

**Scope:** Static MOTION LAB source, both home themes, four creative engines, export, project handling, and browser interaction.

## Verified results

| Suite | Observed result | Coverage |
|---|---|---|
| Node unit tests | **75 passed / 0 failed** | Sorting and selected graph, pathfinding, data-structure edge cases |
| Extended Chromium browser audit | **29 passed / 0 failed** | Themes, 4 workspaces, 12 kinetic modes, 12 particle modes, 15 poster styles, image upload, editor/undo, PNG/JPG, JSON import/export, comparison, 8 graph / 4 grid / 6 data-structure modes, engine transfer and responsive 390px layout |
| Focused Chromium regression | **10 passed / 0 failed** | Spring navigation, particle painting at full budget, multiple emitters, algorithm step controls, export, library fallback, no JS exceptions |

Browser tests rendered the real HTML, generated JS bundle, CSS and image assets directly in Chromium. This environment disallows local HTTP/file URL navigation in Chromium, so it is **not** a true public-origin hosting test. Browser tests used `set_content`; to test the project-library fallback they substituted a small `localStorage` shim, since this special `about:blank` origin disallows native browser storage. **Native IndexedDB durability across full page reload was not verified** in the restricted environment.

## Corrected in 1.4

1. **Algorithm execution / step controls.** STEP NEXT / PREVIOUS pauses live playback and resets its timer, so automatic advancement cannot override a deliberate step. EXECUTE resumes playback. Step descriptions and pseudocode now reflect the current frame.
2. **Particle Paint brush.** It creates visible new particles even when the particle budget is full; previously this interaction did nothing under normal conditions.
3. **Particle emitter controls.** Multiple fountain emitters now generate particles at independent spawn positions with configurable birth rates. Emitter coordinates are editable and the Move Emitter tool allows pointer dragging.
4. **Graph editor resilience.** Removing a start/target node reassigns a valid remaining endpoint; graph controls refresh. Moving nodes recalculates the algorithm. Undirected reverse-duplicate edges are prevented.
5. **Negative-number comparison display.** Sorting comparison bars correctly handle negative values instead of extending out of the drawing region.
6. **Spring frame independence.** Homepage card physics responds to elapsed time instead of assuming 60 Hz.
7. **Rapid card navigation.** An in-progress portal animation can finish early when another navigation is requested, avoiding ignored clicks.
8. **Project storage stability.** IndexedDB operations now resolve on transaction completion. A localStorage fallback is available where IndexedDB is blocked but localStorage remains available.
9. **Project ID compatibility.** A collision-resistant fallback is available if `crypto.randomUUID` is unsupported, such as on insecure local origins.
10. **Recording resource management.** Media tracks are stopped on success/failure, empty recordings are rejected, and recording error cleanup is improved.
11. **Export URL lifecycle.** Object URLs are retained long enough to give slower downloads a chance to start before revocation.
12. **Array input validation.** Sorting input rejects blank comma-separated entries rather than silently turning them into zeros.

## Explicit limitations — not certified as complete

- **Visual materials:** White mode deliberately uses a raster-backed high-resolution train image. The metal, glass and landscape are not live 3D geometry or independently editable material layers.
- **Waitlist and blog:** The waitlist has no external signup backend. Pricing/blog links show on-site informational text rather than separate live services.
- **Original master-spec gaps:** Character-to-character rigid collisions, full glyph deformation, particle-to-particle collision simulation, SVG poster export, advanced visual timelines and every originally proposed editing control are not all implemented.
- **Real device / production:** No real GitHub Pages deployment, Safari/Firefox compatibility test, multi-hour device memory soak, or native IndexedDB reload durability test was performed.
- **Recording:** Browser MediaRecorder format/support varies and was not verified on every browser. Unsupported browsers display a clear error.
- **Fallback storage:** localStorage has much smaller quotas than IndexedDB and can reject large image-heavy projects. Users should export JSON copies for backup.

## How to verify after deployment

1. Open the GitHub Pages site, switch between Black and White modes, and refresh to confirm the preference is remembered.
2. Open every workspace from the homepage and return using ALL WORKSPACES.
3. In Kinetic and Particle World, change presets, drag on the canvas, then export images.
4. In Poster Machine, upload a picture, edit and undo changes, export PNG/JPG, and import/export a JSON project.
5. Save a named project to the library, reload the page, reopen it and confirm the project state matches.
6. In Algorithm Arena, step forward/back, compare sorting modes, edit a graph and generate a grid maze.
7. Repeat on mobile, Safari/Firefox, and an extended session to catch issues outside the sandbox.


## 1.5 — Theme Morph QA

Verified in headless Chromium at 1448 × 1086:

- Dark home displayed its four animated Canvas cards.
- Dark → light generated **four real moving overlay cards**, with their positions moving downward and the white card material becoming visible.
- Light theme returned to the full-size reference train-window scene.
- Light → dark generated four moving cards returning upward.
- Black gallery restored after transition without lingering morph layers.
- All four engines remained accessible after the transition.

Verified separately in Chromium at 390 × 844:

- Both theme directions completed with no horizontal overflow.
- Switching used responsive mobile card targets.
- JavaScript runtime exceptions: **0** in verified runs.

Verified with `prefers-reduced-motion: reduce`:

- Both toggles applied immediately with no shared-element animation.

Unit suite: `node --test tests/algorithms.test.mjs` — **75 passed, 0 failed**.

Notes: desktop reference's exact metal/glass appearance remains image-backed rather than a real-time 3D model. Browser verification does not prove every advanced feature in the original large prompt or exhaustive Safari/Firefox compatibility.

## 1.6 — Interaction & black-material audit

| Check | Result |
|---|---|
| White-icon shapes matched by four independent black-chrome versions | PASS; packaged `assets/dark/*.webp` |
| Black gallery old symbols hidden | PASS |
| New icons loaded with real image dimensions in Chromium | PASS |
| Hover tilt, material glow and floating icon presentation | PASS |
| Dark-grid pointer glow and background click ripple | PASS |
| Theme switch morph contains four dark material faces | PASS |
| Theme switching and return without leftover clone layers | PASS |
| Light-mode reference artwork and clickable navigation | PASS |
| Inspector group collapse/expand and ARIA expanded state | PASS |
| 1–4 keyboard engine navigation; T theme; Esc return | PASS |
| All four workspaces reachable after replacing icons | PASS |
| Poster Machine live PNG export | PASS |
| 390 px mobile Black and White states without horizontal overflow | PASS |
| Runtime page exceptions in the verified browser run | 0 |
| Node algorithm unit tests | 75/75 |

One real usability problem was fixed during 1.6 QA: the Black Mode header's LOCAL / LIVE button overlapped the fixed theme picker and was impossible to click. Header spacing now reserves room so the button is reachable by mouse and keyboard.

The browser test uses offline-inlined assets because this testing container blocks direct `http://localhost` and `file://` navigation in its Chromium instance. It verifies rendered DOM functionality, not public GitHub Pages deployment, native persistent IndexedDB reload behavior, Safari/Firefox, or extended GPU-memory stability.


### 1.7 — Top navigation cleanup verification (Nov 19, 2026)
- Browser rendered 1448×1086 dark + light home, four live workspaces, and 390×844 dark + light home.
- Black header contains only title; white background navigation is visually obscured and DOM hotspots removed.
- Shared theme switch is visible in both modes; black → white → black tested.
- All four engine entry/return flows and Poster Machine PNG export confirmed.
- Mobile horizontal overflow absent.
- Browser page JavaScript errors: 0.
- `node --test tests/*.test.mjs`: 75 pass / 0 fail.
- Note: this is an interface regression pass, not a repeat of every original advanced feature test.
