import type { CropState } from '../../types'

export interface CropGeometry {
  rotatedWidth: number
  rotatedHeight: number
  outputAspect: number
  cropOrigin: [number, number]
  cropSize: [number, number]
  cropWidthPx: number
  cropHeightPx: number
}

const ASPECT_VALUES = {
  '1:1': 1,
  '4:5': 4 / 5,
  '9:16': 9 / 16,
  '2:3': 2 / 3,
} as const

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export function parseAspectRatio(aspect: CropState['aspect'], rotatedWidth: number, rotatedHeight: number): number {
  if (aspect === 'original') return rotatedWidth / rotatedHeight
  return ASPECT_VALUES[aspect]
}

export function getCropGeometry(width: number, height: number, crop: CropState): CropGeometry {
  const rotated = crop.rotation === 90 || crop.rotation === 270
  const rotatedWidth = rotated ? height : width
  const rotatedHeight = rotated ? width : height

  const aspect = parseAspectRatio(crop.aspect, rotatedWidth, rotatedHeight)
  const sourceAspect = rotatedWidth / rotatedHeight

  let cropW = 1
  let cropH = 1
  if (sourceAspect > aspect) {
    cropW = (aspect * rotatedHeight) / rotatedWidth
  } else {
    cropH = rotatedWidth / (aspect * rotatedHeight)
  }

  const zoom = clamp(crop.zoom, 1, 4)
  cropW /= zoom
  cropH /= zoom

  const slackX = Math.max(0, 1 - cropW)
  const slackY = Math.max(0, 1 - cropH)
  const originX = slackX * (0.5 + 0.5 * clamp(crop.offsetX, -1, 1))
  const originY = slackY * (0.5 + 0.5 * clamp(crop.offsetY, -1, 1))

  return {
    rotatedWidth,
    rotatedHeight,
    outputAspect: aspect,
    cropOrigin: [originX, originY],
    cropSize: [cropW, cropH],
    cropWidthPx: Math.max(1, Math.round(cropW * rotatedWidth)),
    cropHeightPx: Math.max(1, Math.round(cropH * rotatedHeight)),
  }
}

export function getPreviewDimensions(geometry: CropGeometry, maxSide = 1400): { width: number; height: number } {
  const longest = Math.max(geometry.cropWidthPx, geometry.cropHeightPx)
  const scale = Math.min(1, maxSide / longest)
  return {
    width: Math.max(1, Math.round(geometry.cropWidthPx * scale)),
    height: Math.max(1, Math.round(geometry.cropHeightPx * scale)),
  }
}

export function getSlack(crop: CropState, imageWidth: number, imageHeight: number): { x: number; y: number } {
  // Geometry's cropSize is independent of pan offsets; compute it with zero pan.
  const geometry = getCropGeometry(imageWidth, imageHeight, { ...crop, offsetX: 0, offsetY: 0 })
  return {
    x: Math.max(0, 1 - geometry.cropSize[0]),
    y: Math.max(0, 1 - geometry.cropSize[1]),
  }
}
