# Changelog

All notable changes to Softlight are documented here. The format is based on Keep a Changelog, and this project adheres to Semantic Versioning.

## [0.1.0] — 2026-12-15

### Added

- Guided photo preset flow: “What is it?” + “What vibe?” → three local recommendations across different families.
- 120 original parametric presets across 10 families, generated into `src/presets/library.json`.
- WebGL2 live preview and full-resolution export pipeline with 11 adjustments, preset strength, and manual deltas.
- Crop, aspect ratios (original, 1:1, 4:5, 9:16, 2:3), rotate, flip, and zoom/pan.
- Before/after comparison via hold button and `\` key.
- Favorites, recent presets, and persisted preferences.
- Export sheet with JPG/PNG/WebP encoder detection, quality, preview, final dimensions/size, iOS share-sheet support, and a 16.7M pixel cap.
- HEIC fallback via on-demand `heic2any`, with runtime caching and precache exclusion.
- Optional Gemini AI assist (photo type + vibe only, 8s timeout, validated enums, toast-only errors).
- Installable PWA with offline shell, update prompt, icons, and safe-area support.
- Editorial landing page with sample gallery, family tiles, privacy section, CSS micro-interactions, and reduced-motion handling.
- Lazy-loaded editor chunk.
- Unit tests, Playwright smoke test, CI workflow, GitHub Pages deploy workflow, issue templates, and contribution docs.
