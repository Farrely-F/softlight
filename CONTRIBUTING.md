# Contributing to Softlight

Thanks for wanting to make photo editing feel less mysterious. Issues and pull requests are welcome.

## Good first contributions

- Add or improve a preset look (see [`docs/preset-schema.md`](docs/preset-schema.md))
- Try the app on a real iPhone with a HEIC photo and report anything that breaks
- Fix an accessibility issue or improve keyboard support
- Improve the copy in the guided flow for someone who has never edited a photo
- Add a sample photo with a clear license and credit entry

## Development

```bash
npm install
npm run dev
```

Before opening a PR:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Run `npm run test:e2e` locally after `npx playwright install chromium webkit` if you touch the canvas, export, or page transitions.

## Conventions

- **Files and folders are kebab-case**, including component files: `preset-card.tsx`, `use-preview.ts`, `docs/preset-schema.md`. Component names stay PascalCase in code.
- Keep `src/lib/` free of React imports except `use-preview.ts`; hooks live in `src/hooks/`.
- The store calls pure `lib/` functions and never touches the DOM or WebGL.
- New user-facing strings should be short, plain, and friendly. Avoid jargon like “LUT”, “HSL”, or “tone curve” in the primary flow.
- Motion: CSS for hover/press and list swaps; Motion only for page transitions and the export sheet. Animate `transform` and `opacity` only, keep UI motion under 300ms, gate hover motion behind pointer capability, and respect `prefers-reduced-motion`.
- Exports must stay under the 16.7M pixel cap until a tiled export exists.
- Do not copy presets, LUTs, or `.xmp` files from Lightroom or paid packs. Presets here are original parametric data.

## Adding a preset

1. Edit `scripts/generate-presets.mjs`.
2. Run `npm run presets:generate`.
3. Run `npm test`; update the recommendation snapshot only if the change is intentional.
4. Include a screenshot or a short note describing which kinds of photos you tested it on.

## Pull request checklist

- [ ] The change is focused and does not reformat unrelated code.
- [ ] `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` pass.
- [ ] Motion changes respect reduced motion and hover gating.
- [ ] Export/HEIC changes were checked on Safari or WebKit if possible.
- [ ] No AI attribution or “generated with” footers in commits or PRs.

## Reporting bugs

Use the bug report template. Include browser, OS, device, file type (JPG/PNG/WebP/HEIC), approximate dimensions, and steps to reproduce. Do not attach private photos; use one of the samples or a synthetic fixture.
