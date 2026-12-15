import { PRESETS } from '../presets'
import type { FamilyId, PhotoType, Preset, Vibe } from '../types'

const PHOTO_TYPE_FAMILY_SCORES: Record<PhotoType, Partial<Record<FamilyId, number>>> = {
  any: {},
  portrait: { portrait: 5, warm: 3, clean: 2, film: 2, pastel: 2, bw: 1 },
  food: { food: 6, warm: 3, clean: 2, pastel: 1 },
  travel: { travel: 6, clean: 3, film: 2, warm: 1 },
  landscape: { travel: 4, clean: 3, film: 2, moody: 2, warm: 1 },
  indoor: { clean: 4, warm: 3, film: 2, pastel: 2, portrait: 1, food: 1 },
  night: { night: 6, moody: 4, film: 2, bw: 1 },
}

const VIBE_FAMILY_SCORES: Record<Vibe, Partial<Record<FamilyId, number>>> = {
  clean: { clean: 5, pastel: 2, film: 1 },
  warm: { warm: 5, portrait: 2, film: 2, food: 1 },
  film: { film: 5, warm: 1, moody: 1, clean: 1 },
  moody: { moody: 5, night: 2, film: 1, bw: 1 },
  pastel: { pastel: 5, clean: 2, portrait: 1, film: 1 },
  bw: { bw: 6 },
  vivid: { travel: 4, food: 4, warm: 1, clean: 1 },
}

export const PHOTO_TYPES: { id: PhotoType; label: string; emoji: string }[] = [
  { id: 'any', label: 'Any', emoji: '✦' },
  { id: 'portrait', label: 'Portrait', emoji: '◐' },
  { id: 'food', label: 'Food', emoji: '◒' },
  { id: 'travel', label: 'Travel', emoji: '◈' },
  { id: 'landscape', label: 'Landscape', emoji: '▲' },
  { id: 'indoor', label: 'Indoor', emoji: '⌂' },
  { id: 'night', label: 'Night', emoji: '☾' },
]

export const VIBES: { id: Vibe; label: string; description: string }[] = [
  { id: 'clean', label: 'Clean', description: 'Bright, airy, understated.' },
  { id: 'warm', label: 'Warm', description: 'Golden, sunlit, inviting.' },
  { id: 'film', label: 'Film', description: 'Soft grain, faded blacks.' },
  { id: 'moody', label: 'Moody', description: 'Deep shadows, cinematic color.' },
  { id: 'pastel', label: 'Pastel', description: 'Gentle, low-contrast, dreamy.' },
  { id: 'bw', label: 'B&W', description: 'Monochrome with presence.' },
  { id: 'vivid', label: 'Vivid', description: 'Color that travels and tastes.' },
]

export interface RecommendationInput {
  photoType: PhotoType
  vibe: Vibe
  presets?: Preset[]
  count?: number
}

export interface ScoredPreset {
  preset: Preset
  score: number
}

/**
 * Local, zero-cost taste guide. It picks the best preset from each family
 * (so the three suggestions are visibly different), then ranks families by
 * how well they match the chosen photo type and vibe.
 */
export function recommendPresets({
  photoType,
  vibe,
  presets = PRESETS,
  count = 3,
}: RecommendationInput): Preset[] {
  const byFamily = new Map<FamilyId, ScoredPreset[]>()

  for (const preset of presets) {
    const score = scorePreset(preset, photoType, vibe)
    const list = byFamily.get(preset.family) ?? []
    list.push({ preset, score })
    byFamily.set(preset.family, list)
  }

  const bestPerFamily: ScoredPreset[] = []
  for (const list of byFamily.values()) {
    // Deterministic tie-break by id so tests never flake.
    list.sort((a, b) => b.score - a.score || a.preset.id.localeCompare(b.preset.id))
    bestPerFamily.push(list[0])
  }

  bestPerFamily.sort((a, b) => b.score - a.score || a.preset.id.localeCompare(b.preset.id))
  return bestPerFamily.slice(0, count).map((item) => item.preset)
}

export function scorePreset(preset: Preset, photoType: PhotoType, vibe: Vibe): number {
  const typeScore = PHOTO_TYPE_FAMILY_SCORES[photoType]?.[preset.family] ?? 0
  const vibeScore = VIBE_FAMILY_SCORES[vibe]?.[preset.family] ?? 0
  const tagScore = photoType !== 'any' && preset.tags.includes(photoType) ? 2 : 0
  return typeScore * 2 + vibeScore * 3 + tagScore
}
