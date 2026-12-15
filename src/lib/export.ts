import type { Adjustments, CropState, DecodedImage, ExportFormat, ExportOptions, LoadedImage } from '../types'
import { getCropGeometry } from './imaging/geometry'
import { WebGLRenderer } from './imaging/renderer'
import { decodeImageForExport } from './image'

/**
 * iOS Safari caps a canvas at roughly 16.7M pixels. Keeping exports under this
 * avoids blank images and tab crashes even for 48MP iPhone photos.
 */
export const MAX_EXPORT_PIXELS = 16_777_216

export interface ExportResult {
  blob: Blob
  width: number
  height: number
  scaled: boolean
  format: string
}

export type SaveResult = 'shared' | 'downloaded' | 'cancelled'

function canvasToBlob(canvas: HTMLCanvasElement, format: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error('The browser could not encode this image. Try another format or a smaller photo.'))
      },
      format,
      quality,
    )
  })
}

function downscaleBy(
  source: CanvasImageSource,
  width: number,
  height: number,
  scale: number,
): { source: CanvasImageSource; width: number; height: number } {
  const nextWidth = Math.max(1, Math.round(width * scale))
  const nextHeight = Math.max(1, Math.round(height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = nextWidth
  canvas.height = nextHeight
  const context = canvas.getContext('2d')
  if (!context) throw new Error('This browser could not prepare the export size.')
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.drawImage(source, 0, 0, nextWidth, nextHeight)
  return { source: canvas, width: nextWidth, height: nextHeight }
}


/** Pure sizing decision shared by the export path and unit tests. */
export function computeExportScale(
  width: number,
  height: number,
  crop: CropState,
  maxPixels = MAX_EXPORT_PIXELS,
  maxTextureSize = 16384,
): number {
  const geometry = getCropGeometry(width, height, crop)
  const cropArea = geometry.cropWidthPx * geometry.cropHeightPx
  return Math.min(1, Math.sqrt(maxPixels / cropArea), maxTextureSize / Math.max(width, height))
}

export async function renderExport(
  image: LoadedImage,
  crop: CropState,
  adjustments: Adjustments,
  options: ExportOptions,
): Promise<ExportResult> {
  const canvas = document.createElement('canvas')
  const renderer = new WebGLRenderer(canvas, { preserveDrawingBuffer: true })
  let decoded: DecodedImage | null = null

  try {
    // The original File is decoded again here only; the preview kept only a 2200px canvas.
    decoded = await decodeImageForExport(image)

    const scale = computeExportScale(decoded.width, decoded.height, crop, MAX_EXPORT_PIXELS, renderer.getMaxTextureSize())

    let prepared: { source: CanvasImageSource; width: number; height: number } = {
      source: decoded.source,
      width: decoded.width,
      height: decoded.height,
    }
    if (scale < 0.999) {
      prepared = downscaleBy(decoded.source, decoded.width, decoded.height, scale)
    }

    const geometry = getCropGeometry(prepared.width, prepared.height, crop)
    renderer.setSource(prepared.source, prepared.width, prepared.height)
    renderer.render({
      sourceWidth: prepared.width,
      sourceHeight: prepared.height,
      targetWidth: geometry.cropWidthPx,
      targetHeight: geometry.cropHeightPx,
      crop,
      adjustments,
    })

    const blob = await canvasToBlob(canvas, options.format, options.quality)
    if (options.format === 'image/webp' && blob.type !== 'image/webp') {
      throw new Error('WebP export is not available in this browser. Try JPG instead.')
    }

    return {
      blob,
      width: geometry.cropWidthPx,
      height: geometry.cropHeightPx,
      scaled: scale < 0.999,
      format: blob.type || options.format,
    }
  } finally {
    decoded?.dispose()
    renderer.dispose(true)
  }
}

let supportedFormatsPromise: Promise<ExportFormat[]> | null = null

/** Checks real encoder support once; Safari sometimes silently returns PNG for WebP. */
export function getSupportedExportFormats(): Promise<ExportFormat[]> {
  if (supportedFormatsPromise) return supportedFormatsPromise
  supportedFormatsPromise = (async () => {
    const candidates: ExportFormat[] = ['image/jpeg', 'image/png', 'image/webp']
    const canvas = document.createElement('canvas')
    canvas.width = 1
    canvas.height = 1
    const supported: ExportFormat[] = []
    for (const format of candidates) {
      try {
        const blob = await canvasToBlob(canvas, format, 0.8)
        if (blob.type === format) supported.push(format)
      } catch {
        // This format is not supported by the browser; hide it from the export UI.
      }
    }
    return supported.length > 0 ? supported : ['image/jpeg', 'image/png']
  })()
  return supportedFormatsPromise
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}

/**
 * On iOS, a download link lands in Files rather than Photos. When the Web Share
 * API can share files, use it so the system sheet offers "Save Image".
 */
export async function saveImage(blob: Blob, filename: string): Promise<SaveResult> {
  const file = new File([blob], filename, { type: blob.type || 'image/jpeg' })
  if (typeof navigator.canShare === 'function' && typeof navigator.share === 'function') {
    try {
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: filename })
        return 'shared'
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
      // Fall back to a plain download when sharing is unavailable or blocked.
    }
  }
  downloadBlob(blob, filename)
  return 'downloaded'
}

export function extensionForFormat(format: ExportOptions['format'] | string): string {
  if (format === 'image/png') return 'png'
  if (format === 'image/webp') return 'webp'
  return 'jpg'
}
