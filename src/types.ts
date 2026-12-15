export const ADJUSTMENT_KEYS = [
  'exposure',
  'contrast',
  'highlights',
  'shadows',
  'temperature',
  'tint',
  'vibrance',
  'saturation',
  'fade',
  'grain',
  'vignette',
] as const

export type AdjustmentKey = (typeof ADJUSTMENT_KEYS)[number]

export type Adjustments = Record<AdjustmentKey, number>

export type PhotoType = 'any' | 'portrait' | 'food' | 'travel' | 'landscape' | 'indoor' | 'night'

export type Vibe = 'clean' | 'warm' | 'film' | 'moody' | 'pastel' | 'bw' | 'vivid'

export type FamilyId = 'clean' | 'warm' | 'film' | 'moody' | 'pastel' | 'bw' | 'food' | 'travel' | 'portrait' | 'night'

export interface Preset {
  id: string
  name: string
  family: FamilyId
  familyName: string
  familyBlurb: string
  familyColors: [string, string, string]
  vibe: Vibe
  tags: PhotoType[]
  note: string
  description: string
  recommendedStrength: number
  swatches: [string, string, string]
  featured: boolean
  params: Adjustments
}

export type AspectRatio = 'original' | '1:1' | '4:5' | '9:16' | '2:3'

export interface CropState {
  aspect: AspectRatio
  zoom: number
  offsetX: number
  offsetY: number
  rotation: 0 | 90 | 180 | 270
  flipX: boolean
  flipY: boolean
}

export interface LoadedImage {
  name: string
  width: number
  height: number
  /** The original file is kept in memory only as a Blob/File and decoded again on export. */
  file: File
  preview: HTMLCanvasElement
  previewWidth: number
  previewHeight: number
  sizeBytes: number
}

export interface DecodedImage {
  source: CanvasImageSource
  width: number
  height: number
  dispose: () => void
}

export type ExportFormat = 'image/jpeg' | 'image/png' | 'image/webp'

export interface ExportOptions {
  format: ExportFormat
  quality: number
}

export const DEFAULT_CROP: CropState = {
  aspect: 'original',
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
  rotation: 0,
  flipX: false,
  flipY: false,
}
