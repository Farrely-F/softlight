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
- **Editorial landing page** — Fraunces + Manrope, paper/ink/tangerine palette, layered sample cards, CSS micro-interactions, and a Motion page transition between landing and editor.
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

## Optional AI assist

Local recommendations always work. AI is an optional second opinion through **any OpenAI-compatible endpoint**:

- In the Guided panel, open **Set up optional AI**. Fill in the endpoint base URL (or full `/chat/completions` URL), a vision-capable model, and an API key if your provider needs one.
- Quick fills are included for **OpenRouter** (`https://openrouter.ai/api/v1`), **OpenAI** (`https://api.openai.com/v1`), and a local **Ollama** `/v1` endpoint (`http://localhost:11434/v1`). The same fields work for vLLM, LiteLLM, a self-hosted gateway, or any OpenAI-compatible proxy.
- The request uses the standard chat-completions multimodal format: a text instruction plus an `image_url` data URL. Nothing is provider-specific.
- The key is stored only in your browser’s `localStorage` and sent as `Authorization: Bearer <key>`; use a server proxy for public deployments.
- The model is asked for a **photo type** and **vibe** only. The local recommendation engine still picks the presets.
- Requests time out after 20 seconds. Errors show a toast and leave the local picks untouched.
- For OpenRouter, use a vision-capable model (including free models where available). For local endpoints, the exact model tag depends on what you have pulled.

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
| `VITE_REPO_URL` | Optional source repository URL shown in the landing footer |
| `VITE_BASE` | Subpath for deployments such as GitHub Pages (`/softlight/`) |

## Deployment

`/.github/workflows/deploy.yml` builds on push to `main` with `VITE_BASE=/${{ github.event.repository.name }}/` and deploys `dist/` to GitHub Pages. Enable Pages → Source: GitHub Actions in the repository settings.

## Contributing

Pull requests are welcome. Read [`CONTRIBUTING.md`](CONTRIBUTING.md), follow the [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md), and use the issue templates. Files and folders are kebab-case, including component files (`preset-card.tsx`). Component names stay PascalCase in code.

## Privacy

Softlight has no backend. Photos are decoded, previewed, and exported in the browser. No analytics or telemetry is included. The optional AI endpoint config and key are stored locally and sent only to the endpoint you configure when you press the AI button.

## Credits

- Sample photos: [Unsplash License](https://unsplash.com/license). See [`public/samples/CREDITS.md`](public/samples/CREDITS.md).
- Presets and the original app: Softlight contributors, MIT.
- Built with React, Vite, Tailwind CSS, Zustand, Motion, lucide-react, Sonner, heic2any, `vite-plugin-pwa`, and Fontsource (Fraunces, Manrope).

## License

MIT © 2026 Softlight contributors. See [`LICENSE`](LICENSE).
