# Preset schema

`src/presets/library.json` is generated from [`scripts/generate-presets.mjs`](../scripts/generate-presets.mjs). It is checked into git so the app can import it statically, and regenerated with:

```bash
npm run presets:generate
```

Each item in the JSON array has this shape:

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | Kebab-case, globally unique, stable. `family-slug` is the convention. |
| `name` | string | Short display name, title case. |
| `family` | string | One of `clean`, `warm`, `film`, `moody`, `pastel`, `bw`, `food`, `travel`, `portrait`, `night`. |
| `familyName` | string | Human-readable family label. |
| `familyBlurb` | string | One-line family description reused on the landing page. |
| `familyColors` | `[hex, hex, hex]` | Family palette used for landing tiles and fallbacks. |
| `vibe` | string | One of `clean`, `warm`, `film`, `moody`, `pastel`, `bw`, `vivid`. Drives the local recommendation weights. |
| `tags` | string[] | Photo types this family suits: `portrait`, `food`, `travel`, `landscape`, `indoor`, `night`. |
| `note` | string | Short guidance shown on the card. |
| `description` | string | `note` + family blurb; available for future search/curation. |
| `recommendedStrength` | number | 0.65–1.0. Applied when the user selects the preset. |
| `swatches` | `[hex, hex, hex]` | Per-preset gradient fallback while thumbnails load. |
| `featured` | boolean | Marks the first look in each family; used on the landing page and family links. |
| `params` | object | The 11 adjustment values below. |

## Parameter ranges

| Parameter | Range | Meaning |
| --- | --- | --- |
| `exposure` | -2 … 2 | Overall brightness. Generator clamps to -1.5 … 1.5. |
| `contrast` | -1 … 1 | Contrast around mid-gray. |
| `highlights` | -1 … 1 | Recover or lift the brightest areas. |
| `shadows` | -1 … 1 | Open or deepen the darkest areas. |
| `temperature` | -1 … 1 | Cool blue to warm gold. |
| `tint` | -1 … 1 | Green to magenta. |
| `vibrance` | -1 … 1 | Lifts muted color while protecting already-saturated pixels. |
| `saturation` | -1 … 1 | Even saturation change; `-1` is monochrome. |
| `fade` | 0 … 1 | Lifts blacks and compresses contrast for a matte finish. |
| `grain` | 0 … 1 | Source-space film grain. |
| `vignette` | 0 … 1 | Darkens the corners. |

The B&W family is forced to `saturation: -1` and `vibrance: 0` by the generator and covered by a unit test.

## How a look is computed

```
effective[key] = clamp(preset.params[key] * strength + manual[key], range[key])
```

- `strength` is 0–1 and only scales the preset.
- `manual` stores the user’s deltas on top. Moving a fine-tune slider writes a delta against the current preset contribution, so changing strength later keeps your tweaks.
- `effective` is what the shader receives.
- `recommendedStrength` is the initial strength when a preset is applied.

## Adding or editing presets

1. Edit the family data or variants in `scripts/generate-presets.mjs`. Keep parameter values inside the slider ranges.
2. Keep families at 12 looks each unless you update the count assertions in `tests/unit/presets.test.ts`.
3. Run `npm run presets:generate`.
4. Run `npm test` to validate count, ids, ranges, and the recommendation snapshot. If you intentionally changed recommendations, update the snapshot with `npx vitest run -u`.
5. Check each new look on a portrait, food, travel, landscape, indoor, and night photo at its recommended strength. The goal is a good default, not the strongest possible effect.

## Licensing and originality

Presets must be original. Do **not** copy Adobe/Lightroom `.xmp` presets, paid preset packs, or third-party LUT data into this library. The parametric approach is intentionally original and portable.
