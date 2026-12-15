import { Check, Heart } from 'lucide-react'
import type { Preset } from '../../types'
import { cn } from '../../lib/cn'

interface PresetCardProps {
  preset: Preset
  selected?: boolean
  favorite?: boolean
  onSelect: (id: string) => void
  onToggleFavorite?: (id: string) => void
  size?: 'default' | 'large'
  thumbnail?: string | null
  className?: string
}

export function PresetCard({
  preset,
  selected = false,
  favorite = false,
  onSelect,
  onToggleFavorite,
  size = 'default',
  thumbnail,
  className,
}: PresetCardProps) {
  const gradient = `linear-gradient(145deg, ${preset.swatches[0]} 0%, ${preset.swatches[1]} 52%, ${preset.swatches[2]} 100%)`

  return (
    <div className={cn('group relative', className)}>
      <button
        type="button"
        onClick={() => onSelect(preset.id)}
        aria-pressed={selected}
        className={cn(
          'pressable block w-full overflow-hidden rounded-[1.05rem] border p-1.5 text-left focus-visible:outline-offset-2',
          selected
            ? 'border-tangerine/80 bg-studio-soft shadow-[0_0_0_1px_rgba(239,91,42,0.25),0_18px_40px_-24px_rgba(239,91,42,0.65)]'
            : 'border-studio-line/80 bg-studio-raised/80 hover:border-cream/20 hover:bg-studio-soft',
        )}
      >
        <div
          className={cn(
            'grain-overlay relative overflow-hidden rounded-[0.72rem]',
            size === 'large' ? 'aspect-[16/9]' : 'aspect-[4/3]',
          )}
          style={{ background: gradient }}
        >
          {thumbnail && (
            <img
              src={thumbnail}
              alt=""
              draggable={false}
              className="absolute inset-0 size-full object-cover"
            />
          )}
          {!thumbnail && <span className="absolute inset-0 bg-[radial-gradient(circle_at_22%_12%,rgba(255,255,255,0.55),transparent_42%)]" />}
          <span className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
          <span className="absolute top-2 left-2 rounded-full bg-black/25 px-1.5 py-0.5 text-[9px] font-bold tracking-[0.14em] text-white/80 uppercase backdrop-blur-sm">
            {preset.familyName.split(' ')[0]}
          </span>
          {selected && (
            <span className="absolute right-2 bottom-2 grid size-6 place-items-center rounded-full bg-cream text-studio shadow-lg">
              <Check className="size-3.5" strokeWidth={2.8} />
            </span>
          )}
        </div>

        <div className={cn('px-1.5', size === 'large' ? 'pt-2.5 pb-1.5' : 'pt-2 pb-1')}>
          <p className={cn('font-semibold text-cream', size === 'large' ? 'text-[15px]' : 'text-[13px]')}>{preset.name}</p>
          <p className={cn('mt-0.5 text-cream/45', size === 'large' ? 'line-clamp-2 text-xs leading-relaxed' : 'truncate text-[10.5px]')}>
            {size === 'large' ? preset.note : preset.familyName}
          </p>
        </div>
      </button>

      {onToggleFavorite && (
        <button
          type="button"
          onClick={() => onToggleFavorite(preset.id)}
          aria-label={favorite ? `Remove ${preset.name} from favorites` : `Add ${preset.name} to favorites`}
          aria-pressed={favorite}
          className={cn(
            'absolute top-2.5 right-2.5 z-10 grid size-7 place-items-center rounded-full border transition duration-200 ease-[var(--ease-out)] active:scale-90',
            favorite
              ? 'border-tangerine/60 bg-tangerine text-white'
              : 'border-white/10 bg-studio/55 text-cream/75 hover:bg-studio/80 hover:text-cream',
          )}
        >
          <Heart className="size-3.5" fill={favorite ? 'currentColor' : 'none'} strokeWidth={2} />
        </button>
      )}
    </div>
  )
}
