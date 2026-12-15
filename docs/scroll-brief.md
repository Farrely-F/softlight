# Landing page scroll brief

Self-authored, not interviewed. The request was "make it more immersive with scroll driven animation", with no further direction. Every decision below is an authored default and can be redirected.

## Journey

1. **Recognition (hero).** A photo tool whose workflow you can see: Photo, Preset, Preview as nodes.
2. **Proof (grade stage, the peak).** The same WebGL shader the editor uses grades real sample photos while you scroll. A before/after divider sweeps across and the eleven adjustment values count up beside it.
3. **Range (looks).** Five starting looks arrive one by one.
4. **Trust (privacy).** One statement read word by word, then two small cards.
5. **Commitment.** The close is the same two actions as the hero: choose a photo, or open the sample.

## Feeling curve

| Act | Feeling | Cause |
|---|---|---|
| Hero | Curious, oriented | Node graph split into planes that drift at different rates as you leave |
| Grade stage | Wonder: "it just got good" | A flat photo is graded under your own scroll; numbers move with it |
| Looks | Easy choice | Cards settle in a stagger, nothing to decode |
| Privacy | Calm, reassured | Words brighten at reading pace, then silence |
| Close | Ready | The page stops moving and offers the two actions |

**Peak.** "I scrolled and the photo got graded, and the sliders were real numbers." It lives in the grade stage, which has the largest scroll span on the page (about 4.6 viewport-heights).

**Tell-someone sentence.** It's the site where scrolling is the strength slider.

**Authored silence.** The privacy statement holds with no motion other than word brightness. The tail of the grade stage holds on the final graded frame.

## Grammar and signature move

Grammar: live surface. The page behaves like the product. The scroll scrubs state in the real renderer, and the page's chrome stays the app's own (existing header, node cards, readouts). This refine keeps the existing sections, copy, anchors and actions rather than rebuilding the page.

Signature move: a single `WebGLRenderer` on a pinned canvas grades the visitor's scroll position, sharing code with the editor (`lib/imaging/renderer`, `lib/adjustments`, `presets`). The readout rail shows the true preset parameters times strength.

## Devices

| Beat | Device |
|---|---|
| Hero | `parallax` planes (headline, graph, glow) |
| Grade stage | `pin` + `scrub` (state scrubbed, not video) |
| Looks | staggered `in` reveal per card |
| Privacy | word-level `kinetic` read |

## Motion off

With `prefers-reduced-motion`, nothing is pinned and no extra scroll height is added. The grade stage shows one graded scene with the divider at the midpoint, the privacy statement is fully visible, and cards are in place.
