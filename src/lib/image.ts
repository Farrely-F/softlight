import type { DecodedImage, LoadedImage } from '../types'

const HEIC_PATTERN = /\.(heic|heif)$/i
const PREVIEW_MAX_SIDE = 2200

function isHeicFile(file: Blob, name = ''): boolean {
  const type = file.type.toLowerCase()
  return type.includes('heic') || type.includes('heif') || HEIC_PATTERN.test(name)
}

function disposeSource(source: CanvasImageSource): void {
  if (typeof ImageBitmap !== 'undefined' && source instanceof ImageBitmap) {
    source.close()
    return
  }
  if (typeof HTMLImageElement !== 'undefined' && source instanceof HTMLImageElement) {
    source.src = ''
  }
}

/**
 * Decode a Blob into a drawable source plus a dispose hook.
 * Do not keep the full-resolution bitmap around after loading: on iOS a 48MP
 * bitmap is roughly 190MB. The original File is stored instead and decoded
 * again only when exporting.
 */
async function decodeSource(blob: Blob): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' })
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        dispose: () => bitmap.close(),
      }
    } catch {
      // Fall through to the <img> decoder; Safari can differ per format.
    }
  }

  const url = URL.createObjectURL(blob)
  try {
    const image = new Image()
    image.decoding = 'async'
    image.src = url
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = () => reject(new Error('This image could not be decoded.'))
    })
    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      dispose: () => disposeSource(image),
    }
  } finally {
    URL.revokeObjectURL(url)
  }
}

async function decodeWithHeicFallback(blob: Blob, name: string): Promise<DecodedImage> {
  try {
    return await decodeSource(blob)
  } catch (firstError) {
    if (!isHeicFile(blob, name)) throw firstError

    try {
      // Loaded on demand so the ~1.3MB decoder never blocks the main bundle.
      const { default: heic2any } = await import('heic2any')
      const converted = await heic2any({ blob, toType: 'image/jpeg', quality: 0.94 })
      const convertedBlob = Array.isArray(converted) ? converted[0] : converted
      return await decodeSource(convertedBlob)
    } catch {
      throw new Error('This HEIC file could not be decoded. Convert it to JPEG first, or open it in Safari.')
    }
  }
}

function makePreview(
  source: CanvasImageSource,
  width: number,
  height: number,
): { canvas: HTMLCanvasElement; width: number; height: number } {
  const scale = Math.min(1, PREVIEW_MAX_SIDE / Math.max(width, height))
  const previewWidth = Math.max(1, Math.round(width * scale))
  const previewHeight = Math.max(1, Math.round(height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = previewWidth
  canvas.height = previewHeight
  const context = canvas.getContext('2d')
  if (!context) throw new Error('This browser could not prepare the image preview.')
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.drawImage(source, 0, 0, previewWidth, previewHeight)
  return { canvas, width: previewWidth, height: previewHeight }
}

export function isSupportedImageFile(file: File): boolean {
  const type = file.type.toLowerCase()
  return (
    type.startsWith('image/') ||
    HEIC_PATTERN.test(file.name) ||
    type.includes('heic') ||
    type.includes('heif')
  )
}

export async function loadImageFile(file: File, displayName = file.name): Promise<LoadedImage> {
  if (!isSupportedImageFile(file)) {
    throw new Error('That file does not look like an image. Try a JPG, PNG, WebP, or HEIC photo.')
  }

  const decoded = await decodeWithHeicFallback(file, file.name)
  const width = decoded.width
  const height = decoded.height
  try {
    const preview = makePreview(decoded.source, width, height)
    return {
      name: displayName,
      width,
      height,
      file,
      preview: preview.canvas,
      previewWidth: preview.width,
      previewHeight: preview.height,
      sizeBytes: file.size,
    }
  } finally {
    decoded.dispose()
  }
}

export async function loadImageFromUrl(url: string, name = 'sample.jpg'): Promise<LoadedImage> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Could not load ${name} (${response.status}).`)
  const blob = await response.blob()
  const file = new File([blob], name, { type: blob.type || 'image/jpeg' })
  return loadImageFile(file, name)
}

/** Decode the original File again at export time. Caller must call dispose(). */
export async function decodeImageForExport(image: LoadedImage): Promise<DecodedImage> {
  return decodeWithHeicFallback(image.file, image.file.name)
}

export function createAiPreviewDataUrl(image: LoadedImage, maxSide = 512): string {
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height))
  const width = Math.max(1, Math.round(image.width * scale))
  const height = Math.max(1, Math.round(image.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Unable to prepare a preview for AI analysis.')
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.drawImage(image.preview, 0, 0, width, height)
  return canvas.toDataURL('image/jpeg', 0.82)
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function stripExtension(name: string): string {
  return name.replace(/\.[^/.]+$/, '')
}
