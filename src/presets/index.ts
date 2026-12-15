import rawPresets from './library.json'
import type { FamilyId, Preset } from '../types'

export const PRESETS = rawPresets as Preset[]

export const PRESET_BY_ID = new Map(PRESETS.map((preset) => [preset.id, preset]))

export interface PresetFamily {
  id: FamilyId
  name: string
  blurb: string
  colors: [string, string, string]
  count: number
}

export const FAMILIES: PresetFamily[] = []
const seenFamilies = new Set<FamilyId>()

for (const preset of PRESETS) {
  if (seenFamilies.has(preset.family)) continue
  seenFamilies.add(preset.family)
  FAMILIES.push({
    id: preset.family,
    name: preset.familyName,
    blurb: preset.familyBlurb,
    colors: preset.familyColors,
    count: PRESETS.filter((item) => item.family === preset.family).length,
  })
}

export const FEATURED_PRESETS = PRESETS.filter((preset) => preset.featured)

export function getPreset(id: string | null | undefined): Preset | null {
  if (!id) return null
  return PRESET_BY_ID.get(id) ?? null
}
