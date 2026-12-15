import { useEffect, useRef, useState, type RefObject } from 'react'
import type { Adjustments, CropState, LoadedImage } from '../../types'
import { getCropGeometry, getPreviewDimensions } from './geometry'
import { WebGLRenderer } from './renderer'

interface UsePreviewOptions {
  image: LoadedImage | null
  adjustments: Adjustments
  crop: CropState
}

export function usePreviewRenderer(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  { image, adjustments, crop }: UsePreviewOptions,
): { error: string | null } {
  const rendererRef = useRef<WebGLRenderer | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [generation, setGeneration] = useState(0)

  // iOS can drop the WebGL context when the tab is backgrounded or memory is tight.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const handleLost = (event: Event) => {
      event.preventDefault()
      setError('The graphics context was interrupted. Restoring the preview…')
    }
    const handleRestored = () => {
      setError(null)
      setGeneration((value) => value + 1)
    }

    canvas.addEventListener('webglcontextlost', handleLost)
    canvas.addEventListener('webglcontextrestored', handleRestored)
    return () => {
      canvas.removeEventListener('webglcontextlost', handleLost)
      canvas.removeEventListener('webglcontextrestored', handleRestored)
    }
  }, [canvasRef])

  // One preview renderer per canvas mount (rebuilt after a context restore).
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    try {
      const renderer = new WebGLRenderer(canvas)
      rendererRef.current = renderer
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to start the WebGL preview.')
      return
    }

    return () => {
      rendererRef.current?.dispose()
      rendererRef.current = null
    }
  }, [canvasRef, generation])

  // Batch slider ticks into one paint per animation frame.
  useEffect(() => {
    if (!image) return
    const frame = requestAnimationFrame(() => {
      const renderer = rendererRef.current
      if (!renderer) return
      try {
        renderer.setSource(image.preview, image.width, image.height)
        const geometry = getCropGeometry(image.width, image.height, crop)
        const { width, height } = getPreviewDimensions(geometry, 1400)
        renderer.render({
          sourceWidth: image.width,
          sourceHeight: image.height,
          targetWidth: width,
          targetHeight: height,
          crop,
          adjustments,
        })
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Unable to render this photo.')
      }
    })

    return () => cancelAnimationFrame(frame)
  }, [image, adjustments, crop, generation])

  return { error }
}
