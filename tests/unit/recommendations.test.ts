import { describe, expect, it } from 'vitest'
import { PHOTO_TYPES, VIBES, recommendPresets } from '../../src/lib/recommendations'
import { PRESETS } from '../../src/presets'

describe('local recommendations', () => {
  it('returns three deterministic, diverse picks for every type/vibe pair', () => {
    for (const photoType of PHOTO_TYPES) {
      for (const vibe of VIBES) {
        const picks = recommendPresets({ photoType: photoType.id, vibe: vibe.id })
        expect(picks).toHaveLength(3)
        expect(new Set(picks.map((preset) => preset.id)).size).toBe(3)
        expect(new Set(picks.map((preset) => preset.family)).size).toBe(3)
        expect(recommendPresets({ photoType: photoType.id, vibe: vibe.id }).map((preset) => preset.id)).toEqual(
          picks.map((preset) => preset.id),
        )
        expect(picks.map((preset) => preset.id)).toMatchSnapshot(`${photoType.id}-${vibe.id}`)
      }
    }
  })

  it('puts the food family first for a vivid food photo', () => {
    const picks = recommendPresets({ photoType: 'food', vibe: 'vivid' })
    expect(picks[0].family).toBe('food')
  })

  it('puts the B&W family first when monochrome is requested', () => {
    const picks = recommendPresets({ photoType: 'portrait', vibe: 'bw' })
    expect(picks[0].family).toBe('bw')
    expect(picks[0].params.saturation).toBe(-1)
  })

  it('does not mutate the source library', () => {
    const before = PRESETS.map((preset) => preset.id).join(',')
    recommendPresets({ photoType: 'travel', vibe: 'film' })
    expect(PRESETS.map((preset) => preset.id).join(',')).toBe(before)
  })
})
