import { describe, expect, it } from 'vitest'
import { neutralAdjustments } from '../../src/lib/adjustments'
import { lookSignature, matchLook, renderPixels, signatureDistance, type Pixels } from '../../src/lib/match'
import { PRESETS } from '../../src/presets'

/** Deterministic "photo": smooth colour field with varied tones, no randomness. */
function makePhoto(seed = 0, size = 48): Pixels {
  const data = new Float32Array(size * size * 3)
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = (y * size + x) * 3
      const u = x / (size - 1)
      const v = y / (size - 1)
      data[i] = 0.15 + 0.7 * Math.abs(Math.sin(u * 3 + seed)) * (0.6 + 0.4 * v)
      data[i + 1] = 0.12 + 0.65 * Math.abs(Math.sin(v * 2.4 + seed * 0.7 + 0.5))
      data[i + 2] = 0.1 + 0.6 * Math.abs(Math.cos((u + v) * 2 + seed * 1.3))
      // Bottom quarter is a neutral grey ramp, like a wall or backdrop: where a grade's cast shows.
      if (y >= size * 0.75) {
        const grey = 0.2 + 0.6 * u
        data[i] = grey
        data[i + 1] = grey
        data[i + 2] = grey
      }
    }
  }
  return { data, width: size, height: size }
}

describe('look matching', () => {
  it('renders neutral adjustments as the identity', () => {
    const photo = makePhoto()
    const out = renderPixels(photo, neutralAdjustments())
    for (let i = 0; i < photo.data.length; i += 1) expect(out.data[i]).toBeCloseTo(photo.data[i], 5)
  })

  it('recovers a known edit: closes most of the gap and goes the right direction', () => {
    const target = makePhoto(0)
    const known = { ...neutralAdjustments(), exposure: 0.3, contrast: 0.25, temperature: 0.4, saturation: -0.25, fade: 0.2 }
    const reference = renderPixels(target, known)
    const result = matchLook(target, reference, [])
    expect(result.closer).toBeGreaterThan(0.85)
    expect(result.adjustments.temperature).toBeGreaterThan(0.15)
    expect(result.adjustments.saturation).toBeLessThan(-0.05)
    expect(result.adjustments.exposure).toBeGreaterThan(0)
  })

  it('matching a photo to itself changes (almost) nothing', () => {
    const photo = makePhoto(1)
    const result = matchLook(photo, photo, PRESETS)
    expect(result.preset).toBeNull()
    for (const value of Object.values(result.adjustments)) expect(Math.abs(value)).toBeLessThan(0.08)
  })

  it('works across different scenes: the look gets closer and edits stay bounded', () => {
    const target = makePhoto(0)
    const referenceScene = renderPixels(makePhoto(2.4), { ...neutralAdjustments(), temperature: 0.5, contrast: 0.3, saturation: 0.2, fade: 0.25 })
    const result = matchLook(target, referenceScene, PRESETS)
    expect(result.after).toBeLessThan(result.before)
    for (const value of Object.values(result.adjustments)) expect(Math.abs(value)).toBeLessThanOrEqual(2)
  })

  it('picks a preset base when it beats plain sliders', () => {
    const target = makePhoto(0)
    const preset = PRESETS.find((item) => item.vibe === 'warm') ?? PRESETS[0]
    const reference = renderPixels(target, { ...neutralAdjustments(), ...Object.fromEntries(Object.entries(preset.params).map(([k, v]) => [k, v * preset.recommendedStrength])) } as never)
    const result = matchLook(target, reference, PRESETS)
    expect(result.preset).not.toBeNull()
    expect(signatureDistance(lookSignature(renderPixels(target, result.adjustments)), result.reference)).toBeLessThan(result.before * 0.2)
  })
})
