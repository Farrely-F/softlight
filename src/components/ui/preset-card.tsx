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
          'pressable block w-full overflow-hidden rounded-[12px] border p-1.5 text-left focus-visible:outline-offset-2',
          selected
            ? 'border-white/35 bg-[#232323] shadow-[0_18px_36px_-22px_rgba(210,166,146,.42)]'
            : 'border-white/10 bg-[#1e1e1e] hover:border-white/20 hover:bg-[#232323]',
        )}
      >
        <div
          className={cn(
            'relative overflow-hidden rounded-[8px]',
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
          <span className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
          <span className="absolute top-1.5 left-1.5 rounded-[5px] border border-white/10 bg-black/40 px-1.5 py-1 text-[9px] leading-none font-medium text-cream/80">
            {preset.familyName.split(' ')[0]}
          </span>
          {selected && (
            <span className="absolute right-1.5 bottom-1.5 grid size-5 place-items-center rounded-full bg-cream text-studio shadow-sm">
              <Check className="size-3" strokeWidth={2.6} />
            </span>
          )}
        </div>

        <div className={cn('px-1', size === 'large' ? 'pt-2 pb-1' : 'pt-1.5 pb-0.5')}>
          <p className={cn('font-medium text-cream', size === 'large' ? 'text-[13px]' : 'text-[12px]')}>{preset.name}</p>
          <p className={cn('mt-0.5 text-cream/35', size === 'large' ? 'line-clamp-2 text-[12px] leading-relaxed' : 'truncate text-[10.5px]')}>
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
            'absolute top-2 right-2 z-10 grid size-6 place-items-center rounded-[6px] border transition duration-200 ease-[var(--ease-out)] active:scale-95',
            favorite
              ? 'border-[#f472d0]/60 bg-[#f472d0] text-[#0b0b0b]'
              : 'border-white/10 bg-black/35 text-cream/70 hover:bg-black/60 hover:text-cream',
          )}
        >
          <Heart className="size-3" fill={favorite ? 'currentColor' : 'none'} strokeWidth={2} />
        </button>
      )}
    </div>
  )
}
