import { useEffect, useMemo, useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { Crop, Eye } from 'lucide-react'
import { NEUTRAL_ADJUSTMENTS, effectiveForPreset } from '../../lib/adjustments'
import { cn } from '../../lib/cn'
import { getCropGeometry } from '../../lib/imaging/geometry'
import { usePreviewRenderer } from '../../lib/imaging/use-preview'
import { getPreset } from '../../presets'
import { useEditorStore } from '../../store/editor-store'
import { CropBar } from './crop-bar'

interface CanvasStageProps {
  cropOpen: boolean
  onToggleCrop: () => void
  /** Rendered under the preview, e.g. the AI prompt bar. */
  footer?: ReactNode
}

interface DragState {
  pointerId: number
  startX: number
  startY: number
  startOffsetX: number
  startOffsetY: number
  slackX: number
  slackY: number
  cropW: number
  cropH: number
  width: number
  height: number
}

export function CanvasStage({ cropOpen, onToggleCrop, footer }: CanvasStageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const dragRef = useRef<DragState | null>(null)

  const image = useEditorStore((state) => state.image)
  const presetId = useEditorStore((state) => state.presetId)
  const strength = useEditorStore((state) => state.strength)
  const manual = useEditorStore((state) => state.manual)
  const crop = useEditorStore((state) => state.crop)
  const showOriginal = useEditorStore((state) => state.showOriginal)
  const setShowOriginal = useEditorStore((state) => state.setShowOriginal)
  const setCrop = useEditorStore((state) => state.setCrop)

  const preset = getPreset(presetId)
  const effective = useMemo(() => effectiveForPreset(preset, strength, manual), [preset, strength, manual])
  const renderAdjustments = showOriginal ? NEUTRAL_ADJUSTMENTS : effective
  const { error } = usePreviewRenderer(canvasRef, { image, adjustments: renderAdjustments, crop })

  const geometry = useMemo(() => (image ? getCropGeometry(image.width, image.height, crop) : null), [image, crop])
  const canDrag = Boolean(cropOpen && geometry && (1 - geometry.cropSize[0] > 0.001 || 1 - geometry.cropSize[1] > 0.001))

  useEffect(() => {
    return () => setShowOriginal(false)
  }, [setShowOriginal])

  if (!image || !geometry) return null

  const holdOriginal = (active: boolean) => setShowOriginal(active)

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!canDrag || !geometry) return
    const target = event.currentTarget
    const slackX = Math.max(0, 1 - geometry.cropSize[0])
    const slackY = Math.max(0, 1 - geometry.cropSize[1])
    target.setPointerCapture(event.pointerId)
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startOffsetX: crop.offsetX,
      startOffsetY: crop.offsetY,
      slackX,
      slackY,
      cropW: geometry.cropSize[0],
      cropH: geometry.cropSize[1],
      width: target.clientWidth || 1,
      height: target.clientHeight || 1,
    }
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const dx = (event.clientX - drag.startX) / drag.width
    const dy = (event.clientY - drag.startY) / drag.height
    const nextX = drag.slackX > 0.001 ? drag.startOffsetX + (-dx * drag.cropW * 2) / drag.slackX : 0
    const nextY = drag.slackY > 0.001 ? drag.startOffsetY + (-dy * drag.cropH * 2) / drag.slackY : 0
    setCrop({ offsetX: nextX, offsetY: nextY })
  }

  const endDrag = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current || dragRef.current.pointerId !== event.pointerId) return
    dragRef.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const presetLabel = preset ? preset.name : 'No preset'
  const strengthLabel = preset ? `${Math.round(strength * 100)}%` : 'Manual'

  return (
    <section className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-2 pt-2 pb-1 font-mono text-[10px] tracking-[0.05em] text-cream/35 uppercase">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-[#f472d0]" aria-hidden="true" />
          Preview
        </span>
        <span className="truncate text-cream/25">
          {image.width} × {image.height}
          {image.width * image.height > 20_000_000 ? ' · large' : ''}
        </span>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center p-2 sm:p-4">
        <div className="flex min-h-0 max-h-full flex-col items-center">
          <div className="relative rounded-[18px] border border-white/10 bg-[#1e1e1e] p-2 shadow-[0_26px_60px_-28px_rgba(199,90,80,.42),0_18px_40px_-24px_rgba(77,155,234,.34)]">
            <div className="relative overflow-hidden rounded-[14px] bg-[#141414]">
              <canvas
                ref={canvasRef}
                className={cn(
                  'block w-auto max-h-[min(33vh,360px)] max-w-full object-contain sm:max-h-[min(58vh,620px)]',
                  canDrag && 'cursor-grab active:cursor-grabbing',
                )}
                style={{ touchAction: canDrag ? 'none' : 'auto' }}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                aria-label={`Preview of ${image.name} with ${showOriginal ? 'the original look' : presetLabel}`}
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/65 to-transparent" aria-hidden="true" />
              <div className="pointer-events-none absolute bottom-2.5 left-3 text-cream">
                <p className="text-[11px] leading-none font-medium">{showOriginal ? 'Original' : 'Final result'}</p>
                <p className="mt-1.5 font-mono text-[9px] text-cream/60">
                  {showOriginal ? image.name : `${presetLabel}${preset ? ` · ${strengthLabel}` : ''}`}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-2 flex items-center gap-1.5 rounded-[10px] border border-white/10 bg-[#1e1e1e] p-1.5">
            <button
              type="button"
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId)
                holdOriginal(true)
              }}
              onPointerUp={() => holdOriginal(false)}
              onPointerCancel={() => holdOriginal(false)}
              onLostPointerCapture={() => holdOriginal(false)}
              onBlur={() => holdOriginal(false)}
              aria-pressed={showOriginal}
              className={cn(
                'pressable inline-flex items-center gap-1.5 rounded-[6px] border px-2 py-1.5 text-[10px] font-medium select-none',
                showOriginal
                  ? 'border-[#4d9bea]/60 bg-[#4d9bea]/15 text-[#a6cff6]'
                  : 'border-white/10 bg-[#141414] text-cream/55 hover:border-white/20 hover:text-cream',
              )}
            >
              <Eye className="size-3" />
              <span className="hidden sm:inline">{showOriginal ? 'Showing original' : 'Hold to compare'}</span>
              <span className="sm:hidden">{showOriginal ? 'Original' : 'Compare'}</span>
            </button>
            <span className="h-4 w-px bg-white/10" aria-hidden="true" />
            <button
              type="button"
              onClick={onToggleCrop}
              aria-pressed={cropOpen}
              className={cn(
                'pressable inline-flex items-center gap-1.5 rounded-[6px] border px-2 py-1.5 text-[10px] font-medium',
                cropOpen
                  ? 'border-[#4d9bea]/60 bg-[#4d9bea]/15 text-[#a6cff6]'
                  : 'border-white/10 bg-[#141414] text-cream/55 hover:border-white/20 hover:text-cream',
              )}
            >
              <Crop className="size-3" />
              Crop
            </button>
          </div>
        </div>

        {error && (
          <div role="alert" className="absolute inset-x-6 top-1/2 mx-auto max-w-sm -translate-y-1/2 rounded-[12px] border border-red-400/20 bg-studio/95 px-4 py-3 text-center text-[11px] leading-relaxed text-red-100/90">
            {error}
          </div>
        )}
      </div>

      {cropOpen && <CropBar onClose={onToggleCrop} />}
      {footer}
    </section>
  )
}
