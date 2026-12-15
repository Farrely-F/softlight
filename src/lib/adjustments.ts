import { ADJUSTMENT_KEYS, type AdjustmentKey, type Adjustments, type Preset } from '../types'

export const ADJUSTMENT_META: Record<
  AdjustmentKey,
  { label: string; shortLabel: string; min: number; max: number; step: number; group: 'light' | 'color' | 'texture'; hint: string }
> = {
  exposure: {
    label: 'Exposure',
    shortLabel: 'Exp',
    min: -2,
    max: 2,
    step: 0.01,
    group: 'light',
    hint: 'Overall brightness.',
  },
  contrast: {
    label: 'Contrast',
    shortLabel: 'Con',
    min: -1,
    max: 1,
    step: 0.01,
    group: 'light',
    hint: 'Space between darks and lights.',
  },
  highlights: {
    label: 'Highlights',
    shortLabel: 'Hi',
    min: -1,
    max: 1,
    step: 0.01,
    group: 'light',
    hint: 'Recover or lift the brightest areas.',
  },
  shadows: {
    label: 'Shadows',
    shortLabel: 'Sh',
    min: -1,
    max: 1,
    step: 0.01,
    group: 'light',
    hint: 'Open up or deepen the darkest areas.',
  },
  temperature: {
    label: 'Temperature',
    shortLabel: 'Temp',
    min: -1,
    max: 1,
    step: 0.01,
    group: 'color',
    hint: 'Cool blue to warm gold.',
  },
  tint: {
    label: 'Tint',
    shortLabel: 'Tint',
    min: -1,
    max: 1,
    step: 0.01,
    group: 'color',
    hint: 'Green to magenta balance.',
  },
  vibrance: {
    label: 'Vibrance',
    shortLabel: 'Vib',
    min: -1,
    max: 1,
    step: 0.01,
    group: 'color',
    hint: 'Lifts muted color while protecting strong color.',
  },
  saturation: {
    label: 'Saturation',
    shortLabel: 'Sat',
    min: -1,
    max: 1,
    step: 0.01,
    group: 'color',
    hint: 'Evenly increases or removes color.',
  },
  fade: {
    label: 'Fade',
    shortLabel: 'Fade',
    min: 0,
    max: 1,
    step: 0.01,
    group: 'texture',
    hint: 'Lifts the blacks for a matte finish.',
  },
  grain: {
    label: 'Grain',
    shortLabel: 'Grain',
    min: 0,
    max: 1,
    step: 0.01,
    group: 'texture',
    hint: 'Adds film-like texture.',
  },
  vignette: {
    label: 'Vignette',
    shortLabel: 'Vig',
    min: 0,
    max: 1,
    step: 0.01,
    group: 'texture',
    hint: 'Gently darkens the corners.',
  },
}

export const ADJUSTMENT_GROUPS: { id: 'light' | 'color' | 'texture'; label: string; keys: AdjustmentKey[] }[] = [
  { id: 'light', label: 'Light', keys: ['exposure', 'contrast', 'highlights', 'shadows'] },
  { id: 'color', label: 'Color', keys: ['temperature', 'tint', 'vibrance', 'saturation'] },
  { id: 'texture', label: 'Texture', keys: ['fade', 'grain', 'vignette'] },
]

export const NEUTRAL_ADJUSTMENTS: Adjustments = {
  exposure: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  temperature: 0,
  tint: 0,
  vibrance: 0,
  saturation: 0,
  fade: 0,
  grain: 0,
  vignette: 0,
}

export const neutralAdjustments = (): Adjustments => ({ ...NEUTRAL_ADJUSTMENTS })

export function clampAdjustment(key: AdjustmentKey, value: number): number {
  const { min, max } = ADJUSTMENT_META[key]
  if (!Number.isFinite(value)) return 0
  return Math.min(max, Math.max(min, value))
}

export function scaleAdjustments(params: Adjustments, strength: number): Adjustments {
  const result = neutralAdjustments()
  for (const key of ADJUSTMENT_KEYS) {
    const value = params[key] * strength
    result[key] = value === 0 ? 0 : value
  }
  return result
}

/**
 * Effective values shown in the fine-tune panel:
 * preset params * strength + manual tweaks on top.
 */
export function combineAdjustments(params: Adjustments, strength: number, manual: Adjustments): Adjustments {
  const result = neutralAdjustments()
  for (const key of ADJUSTMENT_KEYS) {
    const value = params[key] * strength + manual[key]
    result[key] = value === 0 ? 0 : value
  }
  return result
}

export function effectiveForPreset(preset: Preset | null, strength: number, manual: Adjustments): Adjustments {
  const combined = combineAdjustments(preset ? preset.params : NEUTRAL_ADJUSTMENTS, preset ? strength : 0, manual)
  const result = neutralAdjustments()
  for (const key of ADJUSTMENT_KEYS) {
    result[key] = clampAdjustment(key, combined[key])
  }
  return result
}

export function formatAdjustmentValue(key: AdjustmentKey, value: number): string {
  const rounded = Math.abs(value) < 0.005 ? 0 : value
  if (key === 'exposure') {
    return `${rounded > 0 ? '+' : ''}${rounded.toFixed(2)}`
  }
  if (ADJUSTMENT_META[key].max === 1 && ADJUSTMENT_META[key].min === 0) {
    return `${Math.round(rounded * 100)}%`
  }
  return `${rounded > 0 ? '+' : ''}${Math.round(rounded * 100)}`
}

export function hasManualChanges(manual: Adjustments): boolean {
  return ADJUSTMENT_KEYS.some((key) => Math.abs(manual[key]) > 0.001)
}
