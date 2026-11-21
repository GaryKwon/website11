# MOTION LAB 1.10 — D2Coding Workspace

A free, static creative playground with **Kinetic Type**, **Particle World**, **Poster Machine**, and **Algorithm Arena**. All processing stays in your browser. Assets are bundled locally; there are no external API calls, CDNs, paid services, or runtime dependencies.

Official **D2Coding v1.4.0 Regular and Bold** are bundled as local WOFF2 files under the **SIL Open Font License 1.1**. Keep assets/fonts/OFL.txt with the fonts when redistributing this site.

## Run

Open index.html, or serve this directory with Python:

    python -m http.server 8000

Visit [localhost:8000](http://localhost:8000/). Browser storage settings determine whether saved projects remain available.

## Use

- Choose a workspace from the top bar. **Projects**, **Save**, **Export**, and **More** keep common actions together.
- The larger canvas sits beside a compact inspector. The first two control sections start open; expand the others when needed.
- On screens up to 760px wide, **Settings** opens the inline inspector; its sticky header has a **Canvas** button to return to the artwork.
- Dark and light themes remain available. D2Coding covers the interface and new artwork, with 14px control labels and CSS charcoal gradients on dark interface surfaces.
- Existing saved or imported artwork keeps its selected font. Artwork font choices remain available in the editors.
- Kinetic text automatically fits narrow canvases.
- Existing presets, algorithms, layers, local projects, JSON import/export, raster exports, recording, and canvas-to-poster transfer remain available.

Poster Machine uses **Regenerate** in place of simulation restart. Project naming and deletion use in-page dialogs.

The homepage keeps its four cards and theme switch. Its decorative bottom slogans, exploration hint, copyright line, and footer tagline have been removed, along with the editor telemetry footer.

## Develop and verify

After changing a JavaScript source module, rebuild the runtime:

    python scripts/build.py
    npm test

The Python standard-library build script reads and writes UTF-8 on Windows and other platforms. The page loads js/app.bundle.js; editing modules alone does not update the running website. Node runs the tests without installing packages.

The runtime bundle was rebuilt and **86 tests passed, 0 failed**. Latest Chromium checks covered both bundled font weights, Korean text, all four editors, project persistence, JSON/PNG/JPG exports, responsive widths from 320px to 1440px, and a short 32-switch lifecycle diagnostic with garbage collection. See QA_REPORT.md for the tested scope and limits. Legacy Python browser scripts under tests/ target older UI and were not run for this revision.

## GitHub Pages

For the public [GaryKwon/website11](https://github.com/GaryKwon/website11) repository, upload the **contents** of this motion-lab folder so index.html is at the repository root. Under **Settings → Pages → Build and deployment**, choose **Deploy from a branch**, branch **main**, folder **/(root)**, and save. Include assets/fonts/ and its license file.

[Open MOTION LAB on GitHub Pages](https://garykwon.github.io/website11/).
