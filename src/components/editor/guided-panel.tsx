import { useMemo, type ReactNode } from 'react'
import { useEditorStore } from '../../store/editor-store'
import { PHOTO_TYPES, VIBES, recommendPresets } from '../../lib/recommendations'
import { cn } from '../../lib/cn'
import type { PhotoType, Vibe } from '../../types'
import { ThumbPresetCard } from './thumb-preset-card'
import { AiAssist } from './ai-assist'

const VIBE_DOTS: Record<Vibe, string> = {
  clean: '#c9d8d2',
  warm: '#e58f4c',
  film: '#b68a5b',
  moody: '#2d5f64',
  pastel: '#c9d8f0',
  bw: '#8f8d88',
  vivid: '#3f8ea8',
}

export function GuidedPanel() {
  const photoType = useEditorStore((state) => state.photoType)
  const vibe = useEditorStore((state) => state.vibe)
  const setPhotoType = useEditorStore((state) => state.setPhotoType)
  const setVibe = useEditorStore((state) => state.setVibe)
  const presetId = useEditorStore((state) => state.presetId)
  const favorites = useEditorStore((state) => state.favorites)
  const applyPreset = useEditorStore((state) => state.applyPreset)
  const toggleFavorite = useEditorStore((state) => state.toggleFavorite)

  const picks = useMemo(() => recommendPresets({ photoType, vibe, count: 3 }), [photoType, vibe])

  const photoTypeLabel = PHOTO_TYPES.find((item) => item.id === photoType)?.label ?? 'Any'
  const vibeMeta = VIBES.find((item) => item.id === vibe)

  return (
    <div className="space-y-5 p-4 sm:p-5">
      <div className="rounded-2xl border border-tangerine/20 bg-tangerine/[0.06] px-3.5 py-3">
        <p className="font-display text-[19px] leading-snug text-cream">
          Not sure what looks good? <span className="text-tangerine italic">Answer two questions.</span>
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-cream/45">
          We&apos;ll choose three different starting points for this photo. You can still change everything after.
        </p>
      </div>

      <section>
        <StepLabel step="01" label="What is it?" />
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {PHOTO_TYPES.map((item) => (
            <ChoiceChip
              key={item.id}
              active={photoType === item.id}
              onClick={() => setPhotoType(item.id as PhotoType)}
            >
              <span aria-hidden="true" className="text-[10px] opacity-70">
                {item.emoji}
              </span>
              {item.label}
            </ChoiceChip>
          ))}
        </div>
      </section>

      <section>
        <StepLabel step="02" label="What vibe?" />
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {VIBES.map((item) => (
            <ChoiceChip
              key={item.id}
              active={vibe === item.id}
              onClick={() => setVibe(item.id as Vibe)}
            >
              <span
                aria-hidden="true"
                className="size-2 rounded-full"
                style={{ background: VIBE_DOTS[item.id] }}
              />
              {item.label}
            </ChoiceChip>
          ))}
        </div>
        {vibeMeta && <p className="mt-2 text-[11px] text-cream/40">{vibeMeta.description}</p>}
      </section>

      <section>
        <div className="flex items-center justify-between gap-3">
          <StepLabel step="03" label="Your three starts" />
          <span className="text-[10px] font-semibold tracking-[0.12em] text-cream/30 uppercase">
            {photoTypeLabel} · {vibeMeta?.label}
          </span>
        </div>
        <div key={`${photoType}-${vibe}`} className="list-swap mt-2.5 space-y-2.5">
          {picks.map((preset) => (
            <ThumbPresetCard
              key={preset.id}
              preset={preset}
              size="large"
              selected={presetId === preset.id}
              favorite={favorites.includes(preset.id)}
              onSelect={applyPreset}
              onToggleFavorite={toggleFavorite}
            />
          ))}
        </div>
        <p className="mt-2.5 text-[11px] leading-relaxed text-cream/35">
          Start with the first one, then lower its strength if it feels like too much.
        </p>
      </section>

      <AiAssist />
    </div>
  )
}

function StepLabel({ step, label }: { step: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="font-mono text-[10px] font-semibold text-tangerine/80">{step}</span>
      <h3 className="text-[11px] font-bold tracking-[0.18em] text-cream/50 uppercase">{label}</h3>
    </div>
  )
}

function ChoiceChip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'pressable inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold',
        active
          ? 'border-tangerine/70 bg-tangerine text-white shadow-[0_8px_20px_-12px_rgba(239,91,42,0.9)]'
          : 'border-studio-line bg-studio-raised/70 text-cream/60 hover:border-cream/20 hover:text-cream/90',
      )}
    >
      {children}
    </button>
  )
}
