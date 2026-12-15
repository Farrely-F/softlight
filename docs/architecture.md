# Architecture

## View flow

- No router. `useEditorStore.view` is `'home' | 'editor'`.
- `src/app.tsx` mounts both pages through `AnimatePresence` (`mode="wait"`), fade + 8px translate, 220ms, strong ease-out, reduced to a fade when `prefers-reduced-motion` is on.
- Browser history mirrors the view: entering the editor pushes `{ view: 'editor' }`; `popstate` syncs the store; going home calls `history.back()` if needed so iOS swipe-back works.
- `editor-page.tsx` is lazy-loaded, so the landing page does not pay for WebGL, export, crop, or AI code.

## State

`src/store/editor-store.ts` is a Zustand store. It imports pure `lib/` functions but never touches the DOM or WebGL.

- Non-persisted: current image, view, loading/error, preset id, strength, manual deltas, crop, guide selections, show-original.
- Persisted (`localStorage` key `softlight-preferences`): favorites, recent presets, AI config (endpoint base URL, API key, vision model). Legacy Gemini-shaped stored configs are normalized safely.
- Selecting a preset sets id, recommended strength, and clears manual deltas. Clearing a preset keeps manual edits.
- `resetAdjustments` returns manual deltas to zero and resets strength to recommended. `resetAll` also clears the preset and crop.

## Image memory

`LoadedImage` keeps:

- `file`: the original File/Blob (cheap)
- `preview`: a 2200px-max HTMLCanvasElement for WebGL preview
- original dimensions and byte size

The full-resolution `ImageBitmap` is disposed right after the preview canvas is drawn. On iPhone a 48MP bitmap is about 190MB, which is enough to trigger a tab reload. Export decodes the original `File` again and disposes the decoded source in `finally`.

## Rendering pipeline

`src/lib/imaging/`

- `geometry.ts` — pure crop math. Takes image dimensions + `CropState` and returns the rotated dimensions, top-left-origin crop origin/size, and pixel output dimensions. Handles aspect ratio, zoom, and clamped pan offsets. Flips are handled in the shader.
- `shaders.ts` — WebGL2 GLSL.
  - Vertex shader passes top-left-origin UVs.
  - Fragment shader samples the texture directly. Orientation is handled by the quad UVs; `UNPACK_FLIP_Y_WEBGL` is **not** used because Chrome ignores it for `ImageBitmap` sources, which previously made exports differ by browser and source type.
  - Color order: white balance → exposure → masked highlights/shadows → contrast → saturation → vibrance → fade → grain → vignette → clamp.
  - Grain is anchored to source pixels using `uSourceSize`, so it does not change scale between preview and export.
- `renderer.ts` — one `WebGLRenderer` per canvas. Binds a VAO containing the full-screen triangle strip, uploads the texture once per source, sets uniforms, draws. `dispose(releaseContext)` deletes resources; export passes `true` to release its throwaway context, preview does not so context-restore cleanup cannot kill a restored context.
- `use-preview.ts` — React hook, the only `lib/imaging` file that imports React. Creates the preview renderer per mount, listens for `webglcontextlost` (`preventDefault`) and `webglcontextrestored` (increments a generation to rebuild the renderer), and batches updates into one `requestAnimationFrame` per frame.
- `thumbnail-service.ts` — one offscreen renderer generates 128px square JPEG thumbnails for preset cards in idle batches of 4, cached by image + preset + framing. Requests from a previous image are rejected and the cache is cleared when the image changes. It never creates one canvas per card.
- `src/hooks/use-preset-thumbnail.ts` — treats thumbnails as an optimistic enhancement; failures keep the gradient swatch fallback.

### Preview vs export

- Preview: `usePreviewRenderer` uploads `image.preview` at ≤1400px output, no persistence buffer.
- Export: `renderExport` creates a throwaway canvas/renderer with `preserveDrawingBuffer: true`, decodes the original file, computes a scale, downscales the decoded source if needed, renders, encodes with `toBlob`, then disposes both.
- Both use the same geometry and shader, so crop, rotation, flip, and adjustments match.

## Export sizing

`MAX_EXPORT_PIXELS = 16_777_216` (iOS Safari’s canvas cap). `computeExportScale` returns the minimum of:

1. `sqrt(MAX_EXPORT_PIXELS / cropArea)`
2. `maxTextureSize / max(sourceWidth, sourceHeight)`
3. `1`

The result is reported in the export sheet. Tiled full-resolution export is intentionally deferred.

## Encoding and saving

- `getSupportedExportFormats()` encodes a 1×1 canvas once and checks `blob.type`, because Safari can silently return PNG for WebP.
- `saveImage()` uses `navigator.canShare({ files })` + `navigator.share()` when available. On iOS this opens the share sheet with “Save Image”; otherwise it falls back to a download link.
- The export sheet requires an explicit user press of **Save image** after rendering, keeping the share call inside a user gesture and giving the user dimensions, file size, and a preview first.

## HEIC

- `decodeSource` tries `createImageBitmap(blob, { imageOrientation: 'from-image' })` and falls back to an `<img>` decoder.
- `decodeWithHeicFallback` catches HEIC decode failures and dynamically imports `heic2any`, then decodes the converted JPEG. Failures show a friendly “convert to JPEG” message.
- `vite-plugin-pwa` runtime-caches the `heic2any-*.js` chunk with `CacheFirst` and excludes it from the precache via `globIgnores`. Samples use `StaleWhileRevalidate`; the app shell, fonts, CSS, JSON and icons are precached.

## PWA

- `registerType: 'prompt'` + `useRegisterSW` from `virtual:pwa-register/react`; a Sonner toast offers **Update** and never reloads mid-edit.
- `apple-touch-icon`, `viewport-fit=cover`, safe-area bottom padding.

## AI boundary

- `src/lib/ai.ts` exports `suggest(imageDataUrl, config, signal)`, `parseAiSuggestion`, `normalizeAiConfig`, `isAiConfigured`, and `resolveChatCompletionsUrl`.
- Vendor-agnostic: requests go to any OpenAI-compatible `/chat/completions` endpoint. The body uses the standard multimodal chat format (text + `image_url` data URL), with optional `Authorization: Bearer <key>`. No provider-specific SDK or header.
- Quick-fill presets in the UI cover OpenRouter, OpenAI, and local Ollama `/v1`; any other base URL or full chat-completions URL works too.
- The model returns `{ photoType, vibe, note }`. `parseAiSuggestion` rejects anything outside the known enums and truncates notes.
- `ai-assist.tsx` aborts after 20 seconds, sets the guide selections on success, and shows a toast on error. It cannot write adjustments or block local picks.
- For a public deployment, proxy the request server-side so the key is not exposed in the client.

## Motion rules

- Motion library only for page transitions and the export sheet.
- Everything else uses CSS transitions/animations: button press, hover lift, matched tabs, list swap, landing reveals, floating sample cards.
- Only `transform` and `opacity` animate for UI motion. Durations stay ≤300ms except landing reveals/floats.
- Hover motion is gated behind `@media (hover: hover) and (pointer: fine)`. `prefers-reduced-motion` removes decorative motion and shortens/removes transforms.

## Testing

- Vitest unit tests: preset schema, adjustment math and clamping, all 49 recommendation pairs snapshot, crop geometry across 5 aspects × 4 rotations + zoom/pan/flip, AI response validation, export pixel/texture cap.
- Playwright smoke test (`tests/e2e/smoke.spec.ts`): landing → sample → preset applied → canvas pixels non-blank → export preview renders with non-zero dimensions. Configured for Chromium and WebKit.
- Manual iPhone checklist before a release: 48MP HEIC, portrait EXIF, background/resume (WebGL context loss), Save to Photos via share sheet, offline launch from home screen.
