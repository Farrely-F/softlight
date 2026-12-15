import { describe, expect, it } from 'vitest'
import { parseAiSuggestion } from '../../src/lib/ai'

describe('AI response validation', () => {
  it('accepts valid photo type and vibe values', () => {
    const parsed = parseAiSuggestion({ photoType: 'portrait', vibe: 'warm', note: '  Soft window light.  ' })
    expect(parsed).toEqual({ photoType: 'portrait', vibe: 'warm', note: 'Soft window light.' })
  })

  it('rejects values outside the known enums', () => {
    expect(() => parseAiSuggestion({ photoType: 'wedding', vibe: 'warm' })).toThrow()
    expect(() => parseAiSuggestion({ photoType: 'portrait', vibe: 'cottagecore' })).toThrow()
    expect(() => parseAiSuggestion({ photoType: 'portrait' })).toThrow()
  })

  it('rejects garbage and empty responses', () => {
    expect(() => parseAiSuggestion(null)).toThrow()
    expect(() => parseAiSuggestion('portrait')).toThrow()
    expect(() => parseAiSuggestion({})).toThrow()
  })

  it('truncates overly long notes', () => {
    const parsed = parseAiSuggestion({ photoType: 'night', vibe: 'moody', note: 'x'.repeat(300) })
    expect(parsed.note).toHaveLength(180)
  })
})
