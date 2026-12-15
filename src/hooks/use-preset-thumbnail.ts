import { useEffect, useState } from 'react'
import { getPresetThumbnail } from '../lib/imaging/thumbnail-service'
import type { CropState, LoadedImage, Preset } from '../types'

export function usePresetThumbnail(
  preset: Preset,
  image: LoadedImage | null,
  crop: CropState,
): string | null {
  const key = image
    ? `${image.name}:${image.width}x${image.height}:${image.sizeBytes}|${preset.id}|${crop.rotation}|${crop.flipX ? 1 : 0}${crop.flipY ? 1 : 0}|${crop.zoom.toFixed(2)}`
    : ''
  const [thumbnail, setThumbnail] = useState<{ key: string; url: string } | null>(null)

  useEffect(() => {
    if (!image || !key) return
    let alive = true
    getPresetThumbnail(preset, image, crop)
      .then((url) => {
        if (alive) setThumbnail({ key, url })
      })
      .catch(() => {
        // Keep the gradient swatch fallback; stale/aborted requests are expected.
      })
    return () => {
      alive = false
    }
  }, [key, preset, image, crop])

  return thumbnail && key && thumbnail.key === key ? thumbnail.url : null
}
