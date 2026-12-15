import { useDeferredValue, useMemo, useState, type ReactNode } from 'react'
import { Heart, Search, X } from 'lucide-react'
import { useEditorStore } from '../../store/editor-store'
import { FAMILIES, PRESETS, getPreset } from '../../presets'
import type { FamilyId } from '../../types'
import { cn } from '../../lib/cn'
import { ThumbPresetCard } from './thumb-preset-card'

type FamilyFilter = 'all' | FamilyId

export function PresetLibrary() {
  const [query, setQuery] = useState('')
  const [family, setFamily] = useState<FamilyFilter>('all')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const deferredQuery = useDeferredValue(query)

  const selectedPresetId = useEditorStore((state) => state.presetId)
  const favorites = useEditorStore((state) => state.favorites)
  const recent = useEditorStore((state) => state.recent)
  const applyPreset = useEditorStore((state) => state.applyPreset)
  const toggleFavorite = useEditorStore((state) => state.toggleFavorite)

  const filtered = useMemo(() => {
    const needle = deferredQuery.trim().toLowerCase()
    return PRESETS.filter((preset) => {
      if (family !== 'all' && preset.family !== family) return false
      if (favoritesOnly && !favorites.includes(preset.id)) return false
      if (!needle) return true
      const haystack = `${preset.name} ${preset.familyName} ${preset.note} ${preset.tags.join(' ')}`.toLowerCase()
      return haystack.includes(needle)
    })
  }, [deferredQuery, family, favoritesOnly, favorites])

  const recentPresets = useMemo(
    () => recent.map((id) => getPreset(id)).filter((preset): preset is NonNullable<typeof preset> => Boolean(preset)).slice(0, 3),
    [recent],
  )

  const showRecent = !deferredQuery.trim() && family === 'all' && !favoritesOnly && recentPresets.length > 0
  const hasFilters = Boolean(query.trim()) || family !== 'all' || favoritesOnly

  const clearFilters = () => {
    setQuery('')
    setFamily('all')
    setFavoritesOnly(false)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-2.5 border-b border-white/10 px-3 pt-3 pb-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-cream/30" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search 120 presets…"
            aria-label="Search presets"
            className="h-9 w-full rounded-[10px] border border-white/10 bg-[#141414] pr-9 pl-9 text-[12px] text-cream placeholder:text-cream/25 focus:border-white/25 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 grid size-6 -translate-y-1/2 place-items-center rounded-full text-cream/45 transition-colors hover:bg-white/10 hover:text-cream"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <div className="no-scrollbar -mx-3 flex gap-1.5 overflow-x-auto px-3">
          <FilterChip active={family === 'all' && !favoritesOnly} onClick={() => setFamily('all')}>
            All
          </FilterChip>
          <FilterChip
            active={favoritesOnly}
            onClick={() => {
              setFavoritesOnly((value) => !value)
              setFamily('all')
            }}
            icon={<Heart className="size-3" fill={favoritesOnly ? 'currentColor' : 'none'} />}
          >
            Saved {favorites.length > 0 ? `(${favorites.length})` : ''}
          </FilterChip>
          {FAMILIES.map((item) => (
            <FilterChip
              key={item.id}
              active={family === item.id && !favoritesOnly}
              onClick={() => {
                setFamily(item.id)
                setFavoritesOnly(false)
              }}
            >
              {item.name}
            </FilterChip>
          ))}
        </div>

        <div className="flex items-center justify-between gap-3 text-[11px] text-cream/35">
          <span>
            {filtered.length} {filtered.length === 1 ? 'preset' : 'presets'}
            {family !== 'all' ? ` · ${FAMILIES.find((item) => item.id === family)?.name}` : ''}
          </span>
          {hasFilters && (
            <button type="button" onClick={clearFilters} className="text-cream/60 transition-colors hover:text-cream">
              Clear filters
            </button>
          )}
        </div>
      </div>

      <div className="thin-scrollbar min-h-0 flex-1 overflow-y-auto px-3 pt-3 pb-5">
        {showRecent && (
          <section className="mb-5">
            <h3 className="mb-2 font-mono text-[10px] tracking-[0.08em] text-cream/30 uppercase">Recently used</h3>
            <div className="grid grid-cols-2 gap-2">
              {recentPresets.map((preset) => (
                <ThumbPresetCard
                  key={`recent-${preset.id}`}
                  preset={preset}
                  selected={selectedPresetId === preset.id}
                  favorite={favorites.includes(preset.id)}
                  onSelect={applyPreset}
                  onToggleFavorite={toggleFavorite}
                />
              ))}
            </div>
          </section>
        )}

        {filtered.length > 0 ? (
          <div className="grid grid-cols-2 gap-2">
            {filtered.map((preset) => (
              <ThumbPresetCard
                key={preset.id}
                preset={preset}
                selected={selectedPresetId === preset.id}
                favorite={favorites.includes(preset.id)}
                onSelect={applyPreset}
                onToggleFavorite={toggleFavorite}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-[14px] border border-dashed border-white/10 px-4 py-9 text-center">
            <p className="text-[14px] font-medium text-cream/85">
              {favoritesOnly ? 'No saved presets yet.' : 'Nothing matches that yet.'}
            </p>
            <p className="mx-auto mt-1.5 max-w-[22ch] text-xs leading-relaxed text-cream/45">
              {favoritesOnly ? 'Tap the heart on any preset to keep it close.' : 'Try a broader search or a different family.'}
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="pressable mt-4 rounded-[8px] border border-white/10 px-3 py-1.5 text-[11px] font-medium text-cream/70 hover:border-white/20 hover:text-cream"
            >
              Show all presets
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function FilterChip({
  active,
  onClick,
  children,
  icon,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
  icon?: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'pressable inline-flex shrink-0 items-center gap-1.5 rounded-[8px] border px-2 py-1 text-[11px] font-medium whitespace-nowrap',
        active
          ? 'border-cream bg-cream text-studio'
          : 'border-white/10 bg-[#141414] text-cream/45 hover:border-white/20 hover:text-cream/80',
      )}
    >
      {icon}
      {children}
    </button>
  )
}
