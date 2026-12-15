import { useMemo, type ReactNode } from 'react'
import { useEditorStore } from '../../store/editor-store'
import { PHOTO_TYPES, VIBES, recommendPresets } from '../../lib/recommendations'
import { cn } from '../../lib/cn'
import type { PhotoType, Vibe } from '../../types'
import { ThumbPresetCard } from './thumb-preset-card'
import { AiAssist } from './ai-assist'
import { ReferenceMatchCard } from './reference-match'

const VIBE_DOTS: Record<Vibe, string> = {
  clean: '#c9d8d2',
  warm: '#d2a692',
  film: '#b68a5b',
  moody: '#4d6a95',
  pastel: '#c9d8f0',
  bw: '#8f8d88',
  vivid: '#4d9bea',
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
    <div className="space-y-4 p-3.5">
      <ReferenceMatchCard />

      <p className="text-[13px] leading-relaxed text-cream/50">
        Or answer two small questions and we&apos;ll choose three different starting points for this photo. You can still change everything after.
      </p>

      <section>
        <StepLabel label="Photo" tone="yellow" />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {PHOTO_TYPES.map((item) => (
            <ChoiceChip key={item.id} active={photoType === item.id} onClick={() => setPhotoType(item.id as PhotoType)}>
              {item.label}
            </ChoiceChip>
          ))}
        </div>
      </section>

      <section>
        <StepLabel label="Mood" tone="green" />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {VIBES.map((item) => (
            <ChoiceChip key={item.id} active={vibe === item.id} onClick={() => setVibe(item.id as Vibe)}>
              <span aria-hidden="true" className="size-1.5 rounded-full" style={{ background: VIBE_DOTS[item.id] }} />
              {item.label}
            </ChoiceChip>
          ))}
        </div>
        {vibeMeta && <p className="mt-2 text-[12px] text-cream/40">{vibeMeta.description}</p>}
      </section>

      <section>
        <div className="flex items-center justify-between gap-3">
          <StepLabel label="Three starts" tone="pink" />
          <span className="font-mono text-[10px] uppercase tracking-[0.04em] text-cream/30">
            {photoTypeLabel} · {vibeMeta?.label}
          </span>
        </div>
        <div key={`${photoType}-${vibe}`} className="list-swap mt-2.5 space-y-2">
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
        <p className="mt-2.5 text-[12px] leading-relaxed text-cream/35">
          Start with the first one, then lower its strength if it feels like too much.
        </p>
      </section>

      <AiAssist />
    </div>
  )
}

function StepLabel({ label, tone }: { label: string; tone: 'yellow' | 'green' | 'pink' }) {
  return (
    <div className="flex items-center gap-1.5">
      <span
        className={cn(
          'size-1.5 rounded-full',
          tone === 'yellow' && 'bg-[#e8e33a]',
          tone === 'green' && 'bg-[#4ade80]',
          tone === 'pink' && 'bg-[#f472d0]',
        )}
      />
      <h3 className="font-mono text-[10px] uppercase tracking-[0.08em] text-cream/45">{label}</h3>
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
        'pressable inline-flex items-center gap-1.5 rounded-[8px] border px-2 py-1.5 text-[11px] font-medium',
        active
          ? 'border-cream bg-cream text-studio'
          : 'border-white/10 bg-[#141414] text-cream/55 hover:border-white/20 hover:text-cream',
      )}
    >
      {children}
    </button>
  )
}
