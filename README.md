# Softlight

**Photo presets without the guesswork.** An open-source, local-first photo preset studio for people who want an Instagrammable or Pinterest-ready feed without learning color grading.

Drop a photo → answer two small questions → get three looks that suit it → adjust the strength, fine-tune, crop, and export. No account, no upload, no cloud.

![Softlight landing page](docs/softlight-home.png)

![Softlight editor with the guided picks panel, photo preview, and adjust sliders](docs/softlight-editor.png)

## What is in v0.1

- **120 original presets across 10 families** — Clean & Bright, Warm & Golden, Film & Grain, Moody & Cinematic, Pastel & Dreamy, Black & White, Food & Table, Travel & Vivid, Portrait & Skin, and Night & Neon. Twelve looks per family, all parametric and editable.
- **Guided picks** — choose “What is it?” and “What vibe?” and the local recommendation engine returns three different families that fit. It runs entirely on-device.
- **Fine-tune controls** — exposure, contrast, highlights, shadows, temperature, tint, vibrance, saturation, fade, grain, and vignette. Preset strength scales only the preset; manual tweaks stay on top.
- **Real rendering** — a custom WebGL2 fragment shader renders the preview and exports at full resolution. Edits are non-destructive.
- **Crop, rotate, flip, zoom** — aspect ratios for the feed: original, 1:1, 4:5, 9:16, and 2:3. Drag the photo to reposition it when zoomed or cropped.
- **Before/after** — hold the compare button, or hold `\` on a keyboard.
- **Favorites and recent presets** — kept in local storage.
- **Live preset thumbnails** — generated from your own photo in idle batches with one offscreen renderer; there is no 120-canvas pile-up.
- **Export sheet** — JPG, PNG, and WebP (detected from real encoder support), quality control, dimensions and file size preview. Exports are capped to 16.7M pixels so 48MP iPhone photos do not crash the canvas.
- **iPhone-friendly** — HEIC fallback via on-demand `heic2any`, `viewport-fit=cover`, safe-area padding, and the Web Share API so “Save image” can open the iOS share sheet (Save to Photos) instead of dropping a file into Files.
- **PWA** — installable, offline shell, update prompt, sample photos cached at runtime. The HEIC decoder is cached on first use and kept out of the install precache.
- **Optional, vendor-agnostic AI assist** — point Softlight at any OpenAI-compatible `/chat/completions` vision endpoint (OpenRouter, OpenAI, Ollama `/v1`, vLLM, LiteLLM, or your own proxy) and a model can read the photo to set the photo type and vibe. It has a 20-second timeout, validates the answer against known enums, and never writes adjustments. The local flow never waits for it.
- **Scroll-driven landing page** — a dark studio page in Outfit, built to be scrubbed rather than read:
  - the hero is a miniature of the real editor (the app's own Logo, preset card and slider components, the real recommendation engine, and photos graded once by the real WebGL shader), with its panels on separate depth planes;
  - a pinned "eleven numbers" stage lets scroll drive the editor's `WebGLRenderer` and the real preset values, with a before/after divider that sweeps across three sample photos;
  - the looks cards settle in as they enter, the privacy statement brightens word by word, and an engraved canyon-and-sunrise footer ends the page.

  With `prefers-reduced-motion` nothing is pinned and no scroll height is added: the stage shows one graded photo with the divider at the midpoint. The design reasoning is in [`docs/scroll-brief.md`](docs/scroll-brief.md).
- **Accessibility and motion** — keyboard focus rings, labelled controls, `prefers-reduced-motion` handling, pointer-gated hover motion, and reduced-motion page transitions.
- **Open-source scaffold** — MIT license, unit tests with Vitest, CI workflow, GitHub Pages deploy workflow, issue templates, and contribution docs.

### Not in v0.1

- Accounts, cloud sync, uploads, analytics
- Batch editing
- RAW files
- Text, stickers, collages, or layered compositing
- Tiled full-resolution export over the iOS canvas cap
- Undo/redo history, LUT file import, and streaming AI responses (roadmap)

## Quick start

Requires Node 20+ (`.nvmrc` pins 22).

```bash
npm install
npm run dev
```

Open the URL Vite prints, then choose a photo or click one of the coast/brunch/portrait samples.

### Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type-check and build the production PWA |
| `npm run preview` | Preview the production build |
| `npm run typecheck` | TypeScript project build |
| `npm run lint` | Run oxlint |
| `npm test` | Run Vitest unit tests |
| `npm run test:watch` | Vitest in watch mode |
| `npm run test:e2e` | Playwright smoke tests (needs `npx playwright install chromium webkit`) |
| `npm run presets:generate` | Regenerate `src/presets/library.json` from `scripts/generate-presets.mjs` |

## Using it on iPhone

1. Open the deployed site in Safari, tap Share → **Add to Home Screen**. It installs as a standalone PWA.
2. `image/*` picks usually hand Safari a JPEG. If a HEIC file arrives directly, Softlight tries native decoding first and falls back to `heic2any`; if a very new or very large HEIC still fails, convert it to JPEG and try again.
3. Export opens a rendered preview first. Tap **Save image**; if the Web Share API can share files, iOS shows the share sheet with **Save Image**. Otherwise it downloads to Files.
4. Large exports are resized to stay under the iOS canvas pixel cap. The export sheet reports the final dimensions and says when a resize happened.

Everything happens in the browser. There is no server component and no upload.

## Optional AI

Local recommendations always work. AI is optional and speaks the **OpenAI-compatible `/chat/completions`** protocol, so OpenRouter, OpenAI, Ollama `/v1`, vLLM, LiteLLM or your own gateway all work.

**Vibe read** (Guided panel): a vision model picks a photo type + vibe; the local engine still ranks presets. 20-second timeout.

**AI agent** (prompt bar under the canvas, or the agent tab / panel): describe the look in words and the model edits the open photo through tools — `search_presets`, `apply_preset`, `set_preset_strength`, `adjust_settings`, `set_crop`, `remove_preset`, `reset_adjustments`, `reset_edits`, `open_export`. Tools run against the real editor store, are validated and clamped, and the loop stops after 6 steps. The model must support vision **and** tool calling.

### Copy a look from another photo

Found a photo whose colors you love? Add it as a **reference** (Guided panel → *Copy a look from another photo*, or the eyedropper button in the prompt bar) and Softlight recreates its grade on your photo.

- **Match instantly** works offline: it measures both photos (tone curve, white-balance cast read from near-neutral areas, saturation, vignette), picks the closest of the 120 presets, then fine-tunes the sliders against a CPU copy of the editor's shader. It runs in a Web Worker, caps every slider, and penalises clipping and big drift, so a bright reference can't burn out a dark photo.
- **Match with AI** runs that first, then sends both images plus the measured numbers to your model, which can refine with the same editing tools (grain, vignette, mood). The reference only ever informs the *grade* — never composition or crop.
- Every step lands in **History**, so you can revert to any earlier point. Reference photos stay in memory and are never uploaded unless you press *Match with AI* (a small preview of each goes to your model).
- You need to download the reference first: browsers can't fetch Unsplash/Pinterest images directly.

### Two ways to power it

- **Bring your own key** — enter endpoint, model and key in AI settings. The key is kept in `sessionStorage` (this tab only). Optionally tick *Remember on this device*: it is stored as AES-256-GCM ciphertext, with the key derived from **your passphrase** (PBKDF2-SHA-512, 310k iterations, random salt/IV). There is no built-in encryption key; forget the passphrase and the saved key is unrecoverable. Requests go from the browser straight to your endpoint.
- **Platform AI (optional, server-side)** — set `AI_BASE_URL`, `AI_MODEL` (and `AI_API_KEY` if needed) in `.env`, then run `npm run dev` or `npm run build && npm run server`. The browser then talks only to `/api/ai/*`; the server owns the key and model, allow-lists request fields, caps body size, and rate-limits per IP (`AI_RATE_LIMIT_PER_MINUTE`, default 20). Leave them blank to disable; users can still bring their own key. Static hosts without the server simply don't offer platform mode.

> **Public deployments:** the platform proxy has no user accounts, so anyone who can reach it can spend your key within the limits. It rejects cross-origin browser requests, non-JSON bodies, non-`data:` images and unknown message shapes, and applies per-client plus global rate limits (`AI_GLOBAL_RATE_LIMIT_PER_MINUTE`). Behind a reverse proxy set `TRUSTED_PROXY=1` so limits key on the real client IP. For anything beyond a demo, put authentication in front of `/api/ai/` and set a spend cap at your provider.

## How presets work

Presets are data, not screenshots. `scripts/generate-presets.mjs` builds `src/presets/library.json` from 10 family definitions × 12 named variants. Each preset contains:

```json
{
  "id": "clean-fresh-air",
  "name": "Fresh Air",
  "family": "clean",
  "vibe": "clean",
  "tags": ["indoor", "landscape", "portrait", "travel"],
  "recommendedStrength": 0.87,
  "swatches": ["#f4f0e8", "#c9d8d2", "#6f8c8b"],
  "params": {
    "exposure": 0.32,
    "contrast": -0.05,
    "highlights": -0.18,
    "shadows": 0.38,
    "temperature": -0.11,
    "tint": 0,
    "vibrance": 0.12,
    "saturation": -0.04,
    "fade": 0.04,
    "grain": 0.02,
    "vignette": 0
  }
}
```

The effective look is `preset.params * strength + manual`, clamped to slider ranges. See [`docs/preset-schema.md`](docs/preset-schema.md) for the full field reference and how to contribute presets.

## Architecture at a glance

- `src/app.tsx` — only the view switch, history mirroring, page transition, PWA update toast, and Sonner toaster.
- `src/pages/` — `landing-page.tsx` and the lazily loaded `editor-page.tsx`.
- `src/components/landing/` — the scroll-driven landing pieces: editor preview hero, pinned grade stage, scroll-scrubbed reveals, the privacy word-read, and the scene footer.
- `src/components/editor/` — preset panel, guided panel, library, AI assist, canvas stage, crop bar, adjust panel, export sheet.
- `src/components/ui/` — shared primitives (slider, logo, preset card, file drop zone).
- `src/lib/imaging/` — crop geometry, GLSL shaders, `WebGLRenderer`, batched preview hook, and the thumbnail service.
- `src/lib/` — adjustments, local recommendations, image loading/HEIC, export, AI client, samples.
- `src/store/editor-store.ts` — Zustand state; persisted favorites, recent presets, and AI settings. It never touches the DOM or WebGL.
- `src/presets/library.json` — generated preset data, checked by unit tests for schema, count, unique ids, and range limits.

See [`docs/architecture.md`](docs/architecture.md) for the rendering and export pipeline, PWA caching decisions, iOS safeguards, and motion rules.

## Environment variables

Copy `.env.example` to `.env` if needed:

| Variable | Purpose |
| --- | --- |
| `VITE_REPO_URL` | Optional source repository URL used by the landing footer's Project links (defaults to this repo) |
| `VITE_BASE` | Subpath for deployments such as GitHub Pages (`/softlight/`) |
| `VITE_SITE_URL` | Absolute public URL (with trailing slash) used for `og:image`, canonical and `og:url` |

## Deployment

`/.github/workflows/deploy.yml` builds on push to `main` with `VITE_BASE=/${{ github.event.repository.name }}/` and deploys `dist/` to GitHub Pages. Enable Pages → Source: GitHub Actions in the repository settings.

## Contributing

Pull requests are welcome. Read [`CONTRIBUTING.md`](CONTRIBUTING.md), follow the [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md), and use the issue templates. Files and folders are kebab-case, including component files (`preset-card.tsx`). Component names stay PascalCase in code.

## Privacy

Photos are decoded, previewed, and exported in the browser; the optional Node server only proxies AI requests and never receives your photo unless you use platform AI (then a small preview of it is sent to the configured model). No analytics or telemetry is included. With your own key, config stays in the browser and requests go only to the endpoint you set.

## Credits

- Sample photos: [Unsplash License](https://unsplash.com/license). See [`public/samples/CREDITS.md`](public/samples/CREDITS.md).
- Presets and the original app: Softlight contributors, MIT.
- Built with React, Vite, Tailwind CSS, Zustand, Motion, lucide-react, Sonner, heic2any, `vite-plugin-pwa`, and Fontsource (Fraunces, Manrope).

## License

MIT © 2026 Softlight contributors. See [`LICENSE`](LICENSE).
