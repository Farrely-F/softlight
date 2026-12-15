import { describe, expect, it } from 'vitest'
import { FAMILIES, PRESETS } from '../../src/presets'
import { ADJUSTMENT_KEYS } from '../../src/types'
import { ADJUSTMENT_META } from '../../src/lib/adjustments'

describe('preset library', () => {
  it('ships 120 presets across 10 families with 12 looks each', () => {
    expect(PRESETS).toHaveLength(120)
    expect(FAMILIES).toHaveLength(10)
    for (const family of FAMILIES) {
      expect(PRESETS.filter((preset) => preset.family === family.id)).toHaveLength(12)
      expect(family.count).toBe(12)
    }
  })

  it('has unique ids and valid hex swatches', () => {
    const ids = new Set(PRESETS.map((preset) => preset.id))
    expect(ids.size).toBe(PRESETS.length)
    for (const preset of PRESETS) {
      expect(preset.id).toMatch(/^[a-z0-9-]+$/)
      expect(preset.swatches).toHaveLength(3)
      for (const swatch of preset.swatches) expect(swatch).toMatch(/^#[0-9a-f]{6}$/i)
    }
  })

  it('keeps every parameter inside the sliders range', () => {
    for (const preset of PRESETS) {
      for (const key of ADJUSTMENT_KEYS) {
        const value = preset.params[key]
        const { min, max } = ADJUSTMENT_META[key]
        expect(Number.isFinite(value), `${preset.id}.${key}`).toBe(true)
        expect(value).toBeGreaterThanOrEqual(min)
        expect(value).toBeLessThanOrEqual(max)
      }
      expect(preset.recommendedStrength).toBeGreaterThanOrEqual(0.65)
      expect(preset.recommendedStrength).toBeLessThanOrEqual(1)
    }
  })

  it('keeps the B&W family truly monochrome', () => {
    const bw = PRESETS.filter((preset) => preset.family === 'bw')
    for (const preset of bw) {
      expect(preset.params.saturation).toBe(-1)
      expect(preset.params.vibrance).toBe(0)
    }
  })
})
