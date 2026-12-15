import type { CropState, LoadedImage, Preset } from '../../types'
import { scaleAdjustments } from '../adjustments'
import { WebGLRenderer } from './renderer'

/**
 * One offscreen renderer handles every preset card thumbnail. Rendering 120
 * live WebGL canvases would be far too expensive on phones, so thumbnails are
 * queued a few at a time during idle frames and cached as small JPEG data URLs.
 */

interface ThumbnailRequest {
  key: string
  resolve: (url: string) => void
  reject: (error: Error) => void
  preset: Preset
  image: LoadedImage
  crop: CropState
}

const THUMB_SIZE = 128
const BATCH_SIZE = 4

const cache = new Map<string, Promise<string>>()
let queue: ThumbnailRequest[] = []
let scheduled = false
let canvas: HTMLCanvasElement | null = null
let renderer: WebGLRenderer | null = null
let renderedSourceKey: string | null = null
let activeImageKey: string | null = null

const imageKey = (image: LoadedImage) => `${image.name}:${image.width}x${image.height}:${image.sizeBytes}`

function ensureRenderer(): WebGLRenderer {
  if (!canvas) {
    canvas = document.createElement('canvas')
    canvas.width = THUMB_SIZE
    canvas.height = THUMB_SIZE
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault()
      renderer = null
      renderedSourceKey = null
      for (const request of queue.splice(0)) request.reject(new Error('Thumbnail renderer interrupted'))
      cache.clear()
    })
  }
  if (!renderer) renderer = new WebGLRenderer(canvas)
  return renderer
}

function switchImage(nextKey: string): void {
  if (activeImageKey === nextKey) return
  activeImageKey = nextKey
  const stale = queue.splice(0)
  for (const request of stale) request.reject(new Error('stale thumbnail request'))
  cache.clear()
  renderedSourceKey = null
}

function renderThumbnail(request: ThumbnailRequest): string {
  const target = ensureRenderer()
  const srcKey = imageKey(request.image)
  if (renderedSourceKey !== srcKey) {
    target.setSource(request.image.preview, request.image.width, request.image.height)
    renderedSourceKey = srcKey
  }

  const thumbnailCrop: CropState = {
    ...request.crop,
    aspect: '1:1',
    offsetX: 0,
    offsetY: 0,
  }

  target.render({
    sourceWidth: request.image.width,
    sourceHeight: request.image.height,
    targetWidth: THUMB_SIZE,
    targetHeight: THUMB_SIZE,
    crop: thumbnailCrop,
    adjustments: scaleAdjustments(request.preset.params, request.preset.recommendedStrength),
  })

  if (!canvas) throw new Error('Thumbnail canvas missing')
  return canvas.toDataURL('image/jpeg', 0.74)
}

function scheduleFlush(): void {
  if (scheduled) return
  scheduled = true

  const flush = () => {
    scheduled = false
    for (let i = 0; i < BATCH_SIZE && queue.length > 0; i += 1) {
      const request = queue.shift()
      if (!request) break
      try {
        request.resolve(renderThumbnail(request))
      } catch (cause) {
        request.reject(cause instanceof Error ? cause : new Error('Thumbnail failed'))
      }
    }
    if (queue.length > 0) scheduleFlush()
  }

  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(flush, { timeout: 80 })
  } else {
    window.setTimeout(flush, 0)
  }
}

export function getPresetThumbnail(preset: Preset, image: LoadedImage, crop: CropState): Promise<string> {
  const nextImageKey = imageKey(image)
  switchImage(nextImageKey)

  const key = `${nextImageKey}|${preset.id}|${crop.rotation}|${crop.flipX ? 1 : 0}${crop.flipY ? 1 : 0}|${crop.zoom.toFixed(2)}`
  const cached = cache.get(key)
  if (cached) return cached

  const promise = new Promise<string>((resolve, reject) => {
    queue.push({ key, resolve, reject, preset, image, crop })
    scheduleFlush()
  })
  cache.set(key, promise)
  promise.catch(() => cache.delete(key))
  return promise
}
