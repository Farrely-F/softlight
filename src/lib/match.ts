import { ADJUSTMENT_KEYS, type AdjustmentKey, type Adjustments, type Preset } from '../types'
import { ADJUSTMENT_META, clampAdjustment, neutralAdjustments, scaleAdjustments } from './adjustments'

/**
 * Reference matching: measure the "look" of a reference photo (tone curve, saturation, white
 * balance, vignette) and search for the editor settings that move *your* photo's look toward it.
 * Everything here is pure and runs on a ~96px sample, so it is instant and works offline.
 */

export interface Pixels {
  /** Interleaved RGB, 0..1. */
  data: Float32Array
  width: number
  height: number
}

export interface LookSignature {
  /** Luma percentiles 2/25/50/75/98. */
  p2: number
  p25: number
  p50: number
  p75: number
  p98: number
  saturation: number
  /** Mean (R - B) over near-neutral pixels: negative is cool, positive is warm. Scene colours barely move it. */
  warmth: number
  /** Mean (G - (R+B)/2) over near-neutral pixels: negative is magenta, positive is green. */
  tint: number
  /** Share of pixels that were near-neutral; low means the cast reading is a weak guess. */
  neutralShare: number
  /** Fraction of pixels with a clipped channel. */
  clipped: number
  /** log(edge luma / centre luma): negative means darker corners. */
  vignette: number
}

const smoothstep = (e0: number, e1: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x))
const luma = (r: number, g: number, b: number): number => r * 0.2126 + g * 0.7152 + b * 0.0722

/** CPU port of the WebGL fragment shader (minus grain and crop), so the matcher sees what the editor will draw. */
export function renderPixels(source: Pixels, adj: Adjustments): Pixels {
  const { width, height } = source
  const out = new Float32Array(source.data.length)
  const expGain = Math.pow(2, adj.exposure * 0.7)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 3
      let r = source.data[i]
      let g = source.data[i + 1]
      let b = source.data[i + 2]

      r += adj.temperature * 0.08 + adj.tint * 0.03
      g -= adj.tint * 0.06
      b -= adj.temperature * 0.08
      b += adj.tint * 0.03

      r *= expGain
      g *= expGain
      b *= expGain

      let l = luma(clamp01(r), clamp01(g), clamp01(b))
      const shadowMask = smoothstep(0.58, 0, l)
      const highlightMask = smoothstep(0.42, 1, l)
      const lift = adj.shadows * shadowMask * 0.22 + adj.highlights * highlightMask * 0.18
      r += lift
      g += lift
      b += lift

      const k = 1 + adj.contrast * 0.85
      r = clamp01((r - 0.5) * k + 0.5)
      g = clamp01((g - 0.5) * k + 0.5)
      b = clamp01((b - 0.5) * k + 0.5)

      l = luma(r, g, b)
      const s = 1 + adj.saturation
      r = l + (r - l) * s
      g = l + (g - l) * s
      b = l + (b - l) * s

      const chroma = clamp01(Math.max(r, g, b) - Math.min(r, g, b))
      l = luma(clamp01(r), clamp01(g), clamp01(b))
      const v = 1 + adj.vibrance * (1 - chroma * 0.7)
      r = l + (r - l) * v
      g = l + (g - l) * v
      b = l + (b - l) * v

      r = r + (r * 0.88 + 0.1 - r) * adj.fade
      g = g + (g * 0.88 + 0.1 - g) * adj.fade
      b = b + (b * 0.88 + 0.1 - b) * adj.fade

      if (adj.vignette > 0) {
        const qx = (x + 0.5) / width - 0.5
        const qy = (y + 0.5) / height - 0.5
        const dist = Math.hypot(qx, qy) * 1.41421356
        const m = 1 - smoothstep(0.34, 0.96, dist) * adj.vignette * 0.62
        r *= m
        g *= m
        b *= m
      }

      out[i] = clamp01(r)
      out[i + 1] = clamp01(g)
      out[i + 2] = clamp01(b)
    }
  }
  return { data: out, width, height }
}

export function lookSignature(px: Pixels): LookSignature {
  const count = px.width * px.height
  const lumas = new Float32Array(count)
  let satSum = 0
  let warmSum = 0
  let tintSum = 0
  let neutralCount = 0
  let midWarm = 0
  let midTint = 0
  let midCount = 0
  let clipCount = 0
  let centreSum = 0
  let centreN = 0
  let edgeSum = 0
  let edgeN = 0
  for (let y = 0; y < px.height; y += 1) {
    for (let x = 0; x < px.width; x += 1) {
      const p = y * px.width + x
      const r = px.data[p * 3]
      const g = px.data[p * 3 + 1]
      const b = px.data[p * 3 + 2]
      const l = luma(r, g, b)
      lumas[p] = l
      const max = Math.max(r, g, b)
      satSum += max > 0.001 ? (max - Math.min(r, g, b)) / max : 0
      if (max >= 0.995 || Math.min(r, g, b) <= 0.005) clipCount += 1
      if (l > 0.2 && l < 0.8) {
        midWarm += r - b
        midTint += g - (r + b) / 2
        midCount += 1
      }
      // Near-grey pixels (walls, skies, backdrops, shadows) show the grade's colour cast
      // without the scene's own colours getting in the way.
      if (max - Math.min(r, g, b) < 0.16 && l > 0.12 && l < 0.88) {
        warmSum += r - b
        tintSum += g - (r + b) / 2
        neutralCount += 1
      }
      const d = Math.hypot((x + 0.5) / px.width - 0.5, (y + 0.5) / px.height - 0.5) * 1.41421356
      if (d < 0.35) {
        centreSum += l
        centreN += 1
      } else if (d > 0.75) {
        edgeSum += l
        edgeN += 1
      }
    }
  }
  const sorted = Array.from(lumas).sort((a, b) => a - b)
  const at = (q: number) => sorted[Math.min(count - 1, Math.max(0, Math.round(q * (count - 1))))]
  const centre = centreN ? centreSum / centreN : 0.5
  const edge = edgeN ? edgeSum / edgeN : centre
  return {
    p2: at(0.02),
    p25: at(0.25),
    p50: at(0.5),
    p75: at(0.75),
    p98: at(0.98),
    saturation: satSum / count,
    warmth: neutralCount >= count * 0.02 ? warmSum / neutralCount : midCount ? midWarm / midCount : 0,
    tint: neutralCount >= count * 0.02 ? tintSum / neutralCount : midCount ? midTint / midCount : 0,
    neutralShare: neutralCount / count,
    clipped: clipCount / count,
    vignette: Math.log((edge + 0.02) / (centre + 0.02)),
  }
}

// How much each measurement matters. A look is mostly white balance and the *shape* of the tone
// curve; overall brightness and colourfulness depend on the scene, so they count less and are
// regularised, otherwise a bright reference would burn out a dark photo.
const WEIGHTS: Record<'p2' | 'p25' | 'p50' | 'p75' | 'p98' | 'saturation' | 'warmth' | 'tint' | 'vignette', number> = {
  p2: 1.3,
  p25: 0.7,
  p50: 0.45,
  p75: 0.7,
  p98: 1.1,
  saturation: 0.9,
  warmth: 3.2,
  tint: 1.2,
  vignette: 0.3,
}

export function signatureDistance(a: LookSignature, b: LookSignature): number {
  // Cast readings are only trustworthy when both photos have neutral areas to read them from.
  const trust = Math.min(1, Math.max(0.25, Math.min(a.neutralShare, b.neutralShare) / 0.06))
  let total = 0
  for (const key of Object.keys(WEIGHTS) as (keyof typeof WEIGHTS)[]) {
    const d = a[key] - b[key]
    total += WEIGHTS[key] * (key === 'warmth' || key === 'tint' ? trust : 1) * d * d
  }
  return total
}

// Per-slider ceilings for matching: strong enough to move a look, too small to wreck a photo.
const MATCH_LIMITS: Partial<Record<AdjustmentKey, [number, number]>> = {
  exposure: [-0.6, 0.6],
  contrast: [-0.5, 0.55],
  highlights: [-0.6, 0.4],
  shadows: [-0.4, 0.6],
  temperature: [-0.7, 0.7],
  tint: [-0.15, 0.15],
  vibrance: [-0.5, 0.6],
  saturation: [-0.6, 0.5],
  fade: [0, 0.5],
  vignette: [0, 0.5],
}

const limit = (key: AdjustmentKey, value: number): number => {
  const [lo, hi] = MATCH_LIMITS[key] ?? [ADJUSTMENT_META[key].min, ADJUSTMENT_META[key].max]
  return Math.min(hi, Math.max(lo, clampAdjustment(key, value)))
}

const SEARCH_KEYS: AdjustmentKey[] = ['exposure', 'contrast', 'highlights', 'shadows', 'temperature', 'tint', 'vibrance', 'saturation', 'fade', 'vignette']
// Pulls the answer toward subtle edits when the reference shows a different scene.
const REGULARIZATION = 0.03
const CLIP_WEIGHT = 8
// A match should read as a grade, not a repaint: bound how far the average pixel may move.
const DRIFT_FREE = 0.09
const DRIFT_WEIGHT = 14

export interface MatchResult {
  /** Closest library preset to start from, or null when plain edits fit better. */
  preset: Preset | null
  /** Final slider values (what the Adjust panel will show). */
  adjustments: Adjustments
  before: number
  after: number
  /** 0..1: how much of the starting look-gap was closed. */
  closer: number
  reference: LookSignature
}

function costOf(target: Pixels, ref: LookSignature, adj: Adjustments, start: Adjustments, baseClip: number): number {
  let reg = 0
  for (const key of SEARCH_KEYS) {
    const { min, max } = ADJUSTMENT_META[key]
    const delta = (adj[key] - start[key]) / (max - min)
    reg += delta * delta
  }
  const rendered = renderPixels(target, adj)
  const sig = lookSignature(rendered)
  let drift = 0
  for (let i = 0; i < rendered.data.length; i += 1) drift += Math.abs(rendered.data[i] - target.data[i])
  drift /= rendered.data.length
  const driftPenalty = Math.max(0, drift - DRIFT_FREE) ** 2 * DRIFT_WEIGHT
  // Never trade detail for a statistic: extra clipped pixels (blown skin, crushed blacks) cost a lot.
  const clipPenalty = Math.max(0, sig.clipped - baseClip - 0.02) * CLIP_WEIGHT
  return signatureDistance(sig, ref) + REGULARIZATION * reg + clipPenalty + driftPenalty
}

/** Coordinate descent over the sliders that shape a look. */
export function refineAdjustments(target: Pixels, ref: LookSignature, start: Adjustments, rounds = 7): Adjustments {
  const baseClip = lookSignature(target).clipped
  let best = { ...start }
  for (const key of SEARCH_KEYS) best[key] = limit(key, best[key])
  let bestCost = costOf(target, ref, best, start, baseClip)
  const steps = new Map(SEARCH_KEYS.map((key) => [key, (ADJUSTMENT_META[key].max - ADJUSTMENT_META[key].min) * 0.22]))
  for (let round = 0; round < rounds; round += 1) {
    let moved = false
    for (const key of SEARCH_KEYS) {
      const step = steps.get(key) ?? 0
      let improved = false
      for (const direction of [1, -1]) {
        const candidate = { ...best, [key]: limit(key, best[key] + direction * step) }
        if (candidate[key] === best[key]) continue
        const cost = costOf(target, ref, candidate, start, baseClip)
        if (cost < bestCost - 1e-9) {
          best = candidate
          bestCost = cost
          improved = true
          moved = true
          break
        }
      }
      if (!improved) steps.set(key, step * 0.5)
    }
    if (!moved && [...steps.values()].every((step, index) => step < (ADJUSTMENT_META[SEARCH_KEYS[index]].max - ADJUSTMENT_META[SEARCH_KEYS[index]].min) * 0.01)) break
  }
  for (const key of ADJUSTMENT_KEYS) best[key] = Math.round(best[key] * 100) / 100
  return best
}

/**
 * Picks the closest preset (or none) as a starting point, then fine-tunes sliders on top.
 * `presets` is injected so tests do not depend on the full library.
 */
export function matchLook(target: Pixels, reference: Pixels, presets: Preset[]): MatchResult {
  const refSig = lookSignature(reference)
  const before = signatureDistance(lookSignature(target), refSig)

  let preset: Preset | null = null
  let start = neutralAdjustments()
  let startDistance = before
  for (const candidate of presets) {
    const adj = scaleAdjustments(candidate.params, candidate.recommendedStrength)
    const distance = signatureDistance(lookSignature(renderPixels(target, adj)), refSig)
    if (distance < startDistance) {
      startDistance = distance
      preset = candidate
      start = adj
    }
  }

  const adjustments = refineAdjustments(target, refSig, start)
  const after = signatureDistance(lookSignature(renderPixels(target, adjustments)), refSig)
  return {
    preset,
    adjustments,
    before,
    after,
    closer: before > 1e-9 ? Math.min(1, Math.max(0, 1 - after / before)) : 1,
    reference: refSig,
  }
}

/** One short line of numbers for the AI to reason about, so it does not have to guess from pixels. */
export function describeSignature(sig: LookSignature): string {
  const f = (n: number) => n.toFixed(2)
  const tone = `luma p2 ${f(sig.p2)}, p50 ${f(sig.p50)}, p98 ${f(sig.p98)}`
  const warm = sig.warmth > 0.03 ? 'warm' : sig.warmth < -0.03 ? 'cool' : 'neutral'
  return `${tone}; saturation ${f(sig.saturation)}; white balance ${warm} (${f(sig.warmth)}); tint ${f(sig.tint)}; corners ${sig.vignette < -0.08 ? 'darkened' : 'even'}`
}
