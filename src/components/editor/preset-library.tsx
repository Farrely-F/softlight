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
      <div className="space-y-3 border-b border-studio-line/70 px-4 pt-3 pb-4 sm:px-5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-cream/35" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search 120 presets…"
            aria-label="Search presets"
            className="h-10 w-full rounded-xl border border-studio-line bg-studio-soft/70 pr-9 pl-9 text-sm text-cream placeholder:text-cream/30 focus:border-tangerine/60 focus:outline-none"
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

        <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:-mx-5 sm:px-5">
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

        <div className="flex items-center justify-between gap-3 text-[11px] text-cream/40">
          <span>
            {filtered.length} {filtered.length === 1 ? 'preset' : 'presets'}
            {family !== 'all' ? ` · ${FAMILIES.find((item) => item.id === family)?.name}` : ''}
          </span>
          {hasFilters && (
            <button type="button" onClick={clearFilters} className="text-tangerine/90 transition-colors hover:text-tangerine">
              Clear filters
            </button>
          )}
        </div>
      </div>

      <div className="thin-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-6 sm:px-5">
        {showRecent && (
          <section className="mb-5">
            <h3 className="mb-2 text-[10px] font-bold tracking-[0.2em] text-cream/35 uppercase">Recently used</h3>
            <div className="grid grid-cols-2 gap-2.5">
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
          <div className="grid grid-cols-2 gap-2.5">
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
          <div className="rounded-2xl border border-dashed border-studio-line px-5 py-10 text-center">
            <p className="font-display text-xl text-cream/85">
              {favoritesOnly ? 'No saved presets yet.' : 'Nothing matches that yet.'}
            </p>
            <p className="mx-auto mt-1.5 max-w-[22ch] text-xs leading-relaxed text-cream/45">
              {favoritesOnly ? 'Tap the heart on any preset to keep it close.' : 'Try a broader search or a different family.'}
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="pressable mt-4 rounded-full border border-cream/15 px-3.5 py-1.5 text-xs font-semibold text-cream/80 hover:bg-white/5"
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
        'pressable inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap',
        active
          ? 'border-tangerine/70 bg-tangerine text-white'
          : 'border-studio-line bg-studio-raised/60 text-cream/55 hover:border-cream/20 hover:text-cream/85',
      )}
    >
      {icon}
      {children}
    </button>
  )
}
