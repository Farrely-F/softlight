# Assessment B — Detector + Browser Evidence (Softlight)

Date: 2026-12-15. Target: production preview http://127.0.0.1:4173. No app files edited.

## 1. CLI detector (static)

| Command | Exit | Output |
|---|---|---|
| `impeccable detect --json src/pages src/components` | **0** | `[]` (empty array) |
| `impeccable detect --json src` | 0 | `[]` |
| `impeccable detect --json --no-config --no-design-system src/pages src/components` | 0 | `[]` (not suppressed by config/ignores) |
| `impeccable detect --json http://127.0.0.1:4173` (URL scan, also `--viewport 390x844`) | n/a (pipe masked exit) | `Error: net::ERR_CONNECTION_REFUSED` then `[]`. Server was verified up (curl 200, node pid listening on 127.0.0.1:4173). Detector's own headless browser could not reach it (likely sandbox/network isolation of the detector's browser). URL-mode scan therefore **failed**; fell back to the in-page overlay below. |

Raw rule counts from static scan: **0 rules, 0 findings, 0 files flagged**. Scanned files: src/pages/{editor-page,landing-page}.tsx, src/components/{editor,ui}/*. Implication: the static detector sees only literal class/CSS patterns; everything below came from the runtime/computed-style overlay, which is the stronger signal here (Tailwind arbitrary values like `text-[9px]` and tokens are resolved at runtime). Static clean ≠ clean design.

## 2. Browser evidence (agent-browser, session `critique-b`)

Steps:
1. `open http://127.0.0.1:4173` → title "Softlight — photo presets without the guesswork". Landing a11y tree: primary nav (How it works / Presets / Privacy), CTA "Start a photo", h1 "Good light, without the guesswork.", "Choose a photo", 3 sample buttons (Coast/Brunch/Portrait), 10 look-family buttons ("12 LOOKS …"), privacy h3s, final CTA.
2. Clicked "Try the sample Coast photo" (@e14) → editor opened with coast.jpg (1600×2400, 678 KB). Tabs: Guided / Library; "Your three starts" recommended presets; Light/Color/Texture sliders all 0; Reset disabled.
3. Applied preset "Clean Slate" (Guided card) → Reset enabled, "PRESET STRENGTH" slider appeared (0.89), sliders updated (exposure 0.20, shadows 0.28, etc.). Works.
4. `agent-browser console` and `errors` after each step: **no console errors, no warnings, no page errors**.
5. Mobile 390×844 on editor: layout reflowed to bottom tabs (Presets / Adjust / Guided / Library), Compare/Crop buttons shown. `scrollWidth == innerWidth == 390` → **no horizontal overflow**. Touch-target sampling (<44px in either dimension) at mobile: Back to home 32×32, Change photo 36×32, Export 98×40, Compare 111×38, Crop 79×38, tab bar buttons 172–185×40, filter chips 65–120×38, favorite stars 28×28 (Add X to favorites), Set up optional AI 173×36, one 1×1 hidden input (file input, fine). So many controls fall under 44px, favorites stars are 28px.
6. Screenshots: /tmp/claude-1000/b-landing.png, b-editor.png, b-preset.png, b-mobile.png (scratchpad, not in repo).

## 3. Impeccable overlay flow

- `impeccable live-server --background` → `{"pid":319545,"port":8400,...}` OK.
- Injected via `eval`: `document.title = "Softlight (impeccable)"` + appended `<script src="http://localhost:8400/detect.js">` to body. Mutable injection worked; no CSP/mixed-content block.
- Waited 3s, read `agent-browser console`. Overlay logged `[impeccable] N anti-patterns found`.
- Stopped: `impeccable live-server stop` → "Stopped live server on port 8400." (port confirmed free afterwards). It warned `could not remove live script tag (config_missing .impeccable/live/config.json)` — nothing had been injected into index.html (grep for 8400/live in index.html: 0 matches). A `.impeccable/live/` dir was created by the server and left behind (can be deleted).
- Browser session closed (`agent-browser close`).

### 3a. Overlay findings — Editor view (coast sample + Clean Slate preset): 33 reported (41 console lines)

Rule counts: undersized-ui-text 15, tiny-text 6, nested-cards 4, low-contrast 3, gpt-thin-border-wide-shadow 3, dark-glow 3, clipped-overflow-container 2, radial-spotlight-glow 1, layout-transition 1, cream-palette 1.

Details:
- clipped-overflow-container ×2: `div.h-dvh.overflow-hidden`, `div.flex.h-dvh.min-h-[520px].flex-col.overflow-hidden.bg-studio.text-cream` clip a positioned child.
- undersized-ui-text (<11px): "1600 × 2400 · 678 KB" (10px), step numerals "01"/"02"/"03" (10px), "Any · Clean" (10px), preset family chips "Clean"/"Pastel"/"Film" (9px), "Optional" (9px), "1600 × 2400 · 89%" (10px), "Fine-tune the look" (10px), "Clean & Bright" (10px), slider group headings "Light"/"Color"/"Texture" (10px).
- tiny-text ×6: 11px body text (5), 10px body text (1).
- low-contrast ×3: white `#ffffff` on accent `#ef5b2a` = **3.4:1** (need 4.5:1) — primary orange buttons/badges.
- dark-glow ×3: colored box-shadow glow `#ef5b2a` on dark bg. gpt-thin-border-wide-shadow ×3: 1px border + 20px/20px/40px shadow blur.
- nested-cards ×4: "Card inside card".
- radial-spotlight-glow: `studio-texture` (#ef5b2a α0.08) on 592×744 surface.
- cream-palette: page bg rgb(242,237,228). layout-transition: `transition: height`.

### 3b. Overlay findings — Landing view: 34 reported (45 lines incl. group markers)

Rule counts (cumulative console included editor run earlier; landing-only list below, from `/tmp/claude-1000/b-landing-findings.txt`):
- all-caps-body: uppercase on 32 chars of body text.
- hero-eyebrow-chip: eyebrow chip "Open-source photo presets studio" above h1.
- kicker-above-heading ×4: "The whole process" / "The library" / "Quiet by design" / "Your next post is in there" above h2s.
- tiny-text: 11px body text.
- low-contrast: `#ef5b2a` on `#f8f4ed` 3.1:1; on `#f2ede4` 2.9:1 (×2); on `#f2e1d5` 2.7:1 (orange text on cream — kickers/links); plus 6× `#f3ede2` on `#f2ede4` 1.0:1 (see false positives).
- ai-color-palette ×2: "Cyan gradient background".
- radial-spotlight-glow ×2: hero (#ef5b2a α0.16, 444×452) and `privacy` section (α0.08, 1280×524).
- undersized-ui-text ×19: "Coastline", "Travel & Vivid", "Brunch", "Food & Table", "Soft Skin", "Portrait & Skin" (hero sample-card captions, 10px); kickers "The whole process", "The library", "Quiet by design" (<11px); "12 looks" ×10 (family-card badge).
- cream-palette; layout-transition (`transition: height`).
- text-occlusion: `span.mt-1.block.text-[9px].font-bold.tracking-[0.18em].uppercase` "original looks" 88% covered by an opaque element (`span.block.rounded-[1.15re…`) — likely real stacking/overlap bug on a sample card caption (9px text also under floor).

## 4. Justified false positives / caveats

- **6× low-contrast "#f3ede2 on #f2ede4 (1.0:1)"** (landing): near-identical light-on-light colors imply the detector resolved the background from the body rather than the actual dark section/photo/gradient the text sits on (cream text intended for dark `bg-studio` blocks). Probable false positive; verify visually in b-landing.png before acting.
- **cyan "ai-color-palette"**: likely a gradient used in photo-preview thumbnails/placeholders, not UI chrome — low confidence; check.
- **nested-cards ×4, clipped-overflow-container ×2**: `h-dvh overflow-hidden` is an app-shell pattern (editor must not scroll the page); clipping is intentional. Treat as low priority unless a real child is cut.
- **cream-palette / layout-transition**: stylistic heuristics; cream is a deliberate brand choice, `transition: height` is a perf hint only.
- **undersized-ui-text on "12 looks" ×10** is one repeated component (one fix), not 10 independent issues.
- **1×1 touch target** is the hidden file input, not a real control.
- Static detector `[]` and overlay disagree because arbitrary Tailwind values/computed styles are only resolved at runtime; neither is wrong.
- Overlay counts differ slightly between header (33/34) and rule tallies because the console buffer is cumulative across navigations and group lines are included.

## 5. Skipped / failed steps

- URL-mode `detect http://127.0.0.1:4173` failed (ERR_CONNECTION_REFUSED from the detector's own browser) despite the server being up; replaced by overlay injection.
- Overlay was not run separately on the mobile viewport (only the layout/overflow/touch-target eval was done at 390×844), nor on Export sheet, Library tab, Crop, or AI setup states.
- live-server `stop` could not remove an injected tag because none was injected (config_missing); harmless. Left `.impeccable/live/` directory created by the server in the repo.
- Brunch/Portrait samples and other presets not exercised.
- Servers/sessions I started (live-server :8400, agent-browser `critique-b`) are stopped/closed. The preview server on :4173 was pre-existing and left running.
