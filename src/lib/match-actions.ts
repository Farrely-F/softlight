import { ADJUSTMENT_KEYS, type LoadedImage } from '../types'
import { ADJUSTMENT_META } from './adjustments'
import { samplePixels } from './image'
import { describeSignature, lookSignature, type LookSignature, type MatchResult } from './match'
import { runMatch } from './match-client'
import { useEditorStore } from '../store/editor-store'

export interface LocalMatch {
  result: MatchResult
  photoBefore: LookSignature
  /** Plain-text findings, shown to the user and handed to the AI. */
  summary: string
}

function sliderSummary(result: MatchResult): string {
  const parts = ADJUSTMENT_KEYS.filter((key) => Math.abs(result.adjustments[key]) >= 0.03).map((key) => {
    const value = result.adjustments[key]
    return `${ADJUSTMENT_META[key].label.toLowerCase()} ${value > 0 ? '+' : ''}${Math.round(value * 100) / 100}`
  })
  return parts.length ? parts.join(', ') : 'no slider changes'
}

/** Measures both photos, finds the closest preset + sliders, and applies them to the editor. */
export async function matchReferenceLocally(image: LoadedImage, reference: LoadedImage): Promise<LocalMatch> {
  const target = samplePixels(image.preview, image.previewWidth, image.previewHeight)
  const ref = samplePixels(reference.preview, reference.previewWidth, reference.previewHeight)
  const result = await runMatch(target, ref)
  useEditorStore.getState().applyLook(result.preset?.id ?? null, result.adjustments)
  const percent = Math.round(result.closer * 100)
  const base = result.preset ? `closest preset "${result.preset.name}"` : 'no preset base'
  return {
    result,
    photoBefore: lookSignature(target),
    summary: `${base}; ${sliderSummary(result)}; looks ${percent}% closer to the reference`,
  }
}

export function referenceNotes(match: LocalMatch): string {
  return [
    `On-device match already applied: ${match.summary}.`,
    `Reference look: ${describeSignature(match.result.reference)}.`,
    `User's photo before matching: ${describeSignature(match.photoBefore)}.`,
  ].join('\n')
}
