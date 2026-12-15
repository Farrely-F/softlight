import type { ReactNode } from 'react'
import { FlipHorizontal2, FlipVertical2, RotateCcw, RotateCw, X } from 'lucide-react'
import { cn } from '../../lib/cn'
import { useEditorStore } from '../../store/editor-store'
import type { AspectRatio } from '../../types'
import { Slider } from '../ui/slider'

const ASPECTS: { id: AspectRatio; label: string }[] = [
  { id: 'original', label: 'Original' },
  { id: '1:1', label: 'Square' },
  { id: '4:5', label: 'Portrait' },
  { id: '9:16', label: 'Story' },
  { id: '2:3', label: 'Classic' },
]

export function CropBar({ onClose }: { onClose: () => void }) {
  const crop = useEditorStore((state) => state.crop)
  const setAspect = useEditorStore((state) => state.setAspect)
  const setCrop = useEditorStore((state) => state.setCrop)
  const resetCrop = useEditorStore((state) => state.resetCrop)

  const rotate = () => {
    setCrop({ rotation: ((crop.rotation + 90) % 360) as 0 | 90 | 180 | 270 })
  }

  return (
    <div className="absolute inset-x-3 bottom-3 z-20 mx-auto max-w-[760px] rounded-[12px] border border-white/10 bg-[#141414]/95 p-3 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)] backdrop-blur-strong">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {ASPECTS.map((aspect) => (
            <button
              key={aspect.id}
              type="button"
              onClick={() => setAspect(aspect.id)}
              aria-pressed={crop.aspect === aspect.id}
              className={cn(
                'pressable rounded-[7px] border px-2 py-1 text-[10px] font-medium',
                crop.aspect === aspect.id
                  ? 'border-cream bg-cream text-studio'
                  : 'border-white/10 bg-[#1e1e1e] text-cream/50 hover:border-white/20 hover:text-cream',
              )}
            >
              {aspect.label}
            </button>
          ))}
        </div>

        <span className="hidden h-5 w-px bg-studio-line sm:block" aria-hidden="true" />

        <div className="flex items-center gap-1.5">
          <ToolButton label="Rotate 90 degrees" onClick={rotate}>
            <RotateCw className="size-3.5" />
          </ToolButton>
          <ToolButton
            label="Flip horizontally"
            active={crop.flipX}
            onClick={() => setCrop({ flipX: !crop.flipX })}
          >
            <FlipHorizontal2 className="size-3.5" />
          </ToolButton>
          <ToolButton
            label="Flip vertically"
            active={crop.flipY}
            onClick={() => setCrop({ flipY: !crop.flipY })}
          >
            <FlipVertical2 className="size-3.5" />
          </ToolButton>
        </div>

        <div className="min-w-[150px] flex-1">
          <Slider
            label="Zoom"
            value={crop.zoom}
            min={1}
            max={4}
            step={0.01}
            displayValue={`${crop.zoom.toFixed(2)}×`}
            hint="Zoom in, then drag the photo to reposition it."
            onValueChange={(zoom) => setCrop({ zoom })}
          />
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={resetCrop}
            className="pressable inline-flex items-center gap-1.5 rounded-[7px] border border-white/10 bg-[#1e1e1e] px-2 py-1.5 text-[10px] font-medium text-cream/55 hover:border-white/20 hover:text-cream"
          >
            <RotateCcw className="size-3" />
            Reset crop
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close crop controls"
            className="pressable grid size-7 place-items-center rounded-[7px] border border-white/10 bg-[#1e1e1e] text-cream/50 hover:border-white/20 hover:text-cream"
          >
            <X className="size-3.5" />
          </button>
        </div>
      </div>
      <p className="mt-2.5 text-[10px] text-cream/30">Tip: zoom in, then drag the photo to compose the frame.</p>
    </div>
  )
}

function ToolButton({
  label,
  active = false,
  onClick,
  children,
}: {
  label: string
  active?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={cn(
        'pressable grid size-7 place-items-center rounded-[7px] border',
        active
          ? 'border-[#4d9bea]/60 bg-[#4d9bea]/15 text-[#a6cff6]'
          : 'border-white/10 bg-[#1e1e1e] text-cream/50 hover:border-white/20 hover:text-cream',
      )}
    >
      {children}
    </button>
  )
}
