import { useEffect, useMemo, useRef, type PointerEvent as ReactPointerEvent } from 'react'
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

export function CanvasStage({ cropOpen, onToggleCrop }: CanvasStageProps) {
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

  const holdOriginal = (active: boolean) => {
    setShowOriginal(active)
  }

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
    <section className="studio-texture relative flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="relative z-10 flex items-center justify-between gap-3 px-4 pt-3.5 sm:px-6">
        <div className="min-w-0">
          <p className="truncate text-[12px] font-semibold text-cream/85">{presetLabel}</p>
          <p className="mt-0.5 truncate text-[10px] text-cream/35">
            {image.width} × {image.height}
            {image.width * image.height > 20_000_000 ? ' · large photo' : ''} · {strengthLabel}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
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
              'pressable inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[10px] font-semibold select-none',
              showOriginal
                ? 'border-tangerine/70 bg-tangerine text-white'
                : 'border-white/10 bg-white/[0.04] text-cream/65 hover:border-white/20 hover:text-cream',
            )}
          >
            <Eye className="size-3.5" />
            <span className="hidden sm:inline">{showOriginal ? 'Showing original' : 'Hold to compare'}</span>
            <span className="sm:hidden">{showOriginal ? 'Original' : 'Compare'}</span>
          </button>
          <button
            type="button"
            onClick={onToggleCrop}
            aria-pressed={cropOpen}
            className={cn(
              'pressable inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[10px] font-semibold',
              cropOpen
                ? 'border-tangerine/70 bg-tangerine text-white'
                : 'border-white/10 bg-white/[0.04] text-cream/65 hover:border-white/20 hover:text-cream',
            )}
          >
            <Crop className="size-3.5" />
            Crop
          </button>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center p-4 pb-6 sm:p-6">
        <canvas
          ref={canvasRef}
          className={cn(
            'mx-auto max-h-[min(46vh,420px)] w-auto max-w-full rounded-[2px] object-contain shadow-[0_36px_90px_-26px_rgba(0,0,0,0.9)] sm:max-h-[min(62vh,680px)]',
            canDrag && 'cursor-grab active:cursor-grabbing',
          )}
          style={{ touchAction: canDrag ? 'none' : 'auto' }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          aria-label={`Preview of ${image.name} with ${showOriginal ? 'the original look' : presetLabel}`}
        />

        {error && (
          <div role="alert" className="absolute inset-x-6 top-1/2 mx-auto max-w-sm -translate-y-1/2 rounded-2xl border border-red-400/20 bg-studio/92 px-4 py-3 text-center text-xs leading-relaxed text-red-100/90 backdrop-blur-strong">
            {error}
          </div>
        )}

        {showOriginal && (
          <span className="pointer-events-none absolute top-5 left-5 rounded-full border border-white/15 bg-black/55 px-2.5 py-1 text-[10px] font-bold tracking-[0.16em] text-cream/80 uppercase backdrop-blur-sm">
            Before
          </span>
        )}
      </div>

      {cropOpen && <CropBar onClose={onToggleCrop} />}
    </section>
  )
}
