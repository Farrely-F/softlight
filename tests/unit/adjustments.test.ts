import { describe, expect, it } from 'vitest'
import {
  NEUTRAL_ADJUSTMENTS,
  combineAdjustments,
  effectiveForPreset,
  formatAdjustmentValue,
  hasManualChanges,
  neutralAdjustments,
  scaleAdjustments,
} from '../../src/lib/adjustments'
import { PRESETS } from '../../src/presets'

describe('adjustment math', () => {
  const preset = PRESETS[0]

  it('combines preset * strength + manual as a non-destructive chain', () => {
    const manual = { ...neutralAdjustments(), exposure: 0.1, grain: 0.05 }
    const combined = combineAdjustments(preset.params, 0.5, manual)
    expect(combined.exposure).toBeCloseTo(preset.params.exposure * 0.5 + 0.1)
    expect(combined.grain).toBeCloseTo(preset.params.grain * 0.5 + 0.05)
  })

  it('clamps the final effective values to slider ranges', () => {
    const manual = { ...neutralAdjustments(), exposure: 5, fade: 3, saturation: -4 }
    const effective = effectiveForPreset(preset, 1, manual)
    expect(effective.exposure).toBeLessThanOrEqual(2)
    expect(effective.fade).toBeLessThanOrEqual(1)
    expect(effective.saturation).toBeGreaterThanOrEqual(-1)
  })

  it('treats a missing preset as neutral and scales presets correctly', () => {
    const effective = effectiveForPreset(null, 1, neutralAdjustments())
    expect(effective).toEqual(NEUTRAL_ADJUSTMENTS)
    const scaled = scaleAdjustments(preset.params, 0)
    expect(scaled).toEqual(NEUTRAL_ADJUSTMENTS)
  })

  it('returns fresh neutral objects and detects manual tweaks', () => {
    const first = neutralAdjustments()
    first.exposure = 0.4
    expect(neutralAdjustments().exposure).toBe(0)
    expect(hasManualChanges(NEUTRAL_ADJUSTMENTS)).toBe(false)
    expect(hasManualChanges(first)).toBe(true)
  })

  it('formats values for the adjust panel', () => {
    expect(formatAdjustmentValue('exposure', 0.5)).toBe('+0.50')
    expect(formatAdjustmentValue('contrast', -0.4)).toBe('-40')
    expect(formatAdjustmentValue('grain', 0.3)).toBe('30%')
    expect(formatAdjustmentValue('vignette', 0)).toBe('0%')
  })
})
