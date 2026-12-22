# Visual direction — Poker Decision Studio

References studied: [House of Yellow](https://houseofyellow.nl/) for large, expressive typography and contrast; [Rosso, via MUUUUU](https://muuuuu.org/zh/industry/technology/25048.html) for the idea of an animated spatial graphic. The implementation uses original code-built graphics rather than either site's assets or code.

QPDS pairs a charcoal/acid-lime introduction with a paper-colored analysis workspace and dark readout. Large condensed display type is balanced by an italic serif line and quiet functional typography. The former introductory rule blocks are kept in a collapsible learning library, leaving the actual hand input central.

- `design.js`: original torus-knot contours, projected onto Canvas 2D. The graphic is decorative and never presented as calculated equity. It follows the pointer, stops offscreen or in hidden tabs, and respects the pause control and `prefers-reduced-motion`.
- Fonts are self-hosted under `frontend/assets/fonts/`: Barlow Condensed, Manrope and Instrument Serif Italic with their license copies. No external font request is required at runtime.
- Existing cards, parameters, language switching, modals, saved situations, range editor, API configuration and replay selectors remain functional.
- Responsive QA covers 320/390/768/1440px; browser checks cover motion pause/resume, keyboard dialog dismissal and the real DPoker export/import flow.
- Desktop/mobile screenshots are stored locally in the companion DPoker checkout’s `artifacts/design/` directory.

## Equity studio

The fanned A♠ K♠ cards open the matching combo-draw exercise. The contour graphic remains decorative. The dark result panel separates pot share, outcome counts, action values and conditional next-card equity. The next-card palette uses both a visible numeric readout and a description on each active card. The controls support arrow keys, Home, End and native button activation. A tab stop leads out of each grid.

The [English](images/equity-en.webp) and [Chinese](images/equity-zh.webp) previews come from the built site using the same hand. To capture a new set, run `python -m scripts.browser_analysis_test --built --screenshots /tmp/qpds-previews` after the frontend build. The script captures 320, 390, 768, 1024 and 1440 pixel layouts and both language versions of the workspace.
