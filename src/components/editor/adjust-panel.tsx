import { Heart, RotateCcw } from 'lucide-react'
import {
  ADJUSTMENT_GROUPS,
  ADJUSTMENT_META,
  effectiveForPreset,
  formatAdjustmentValue,
  hasManualChanges,
} from '../../lib/adjustments'
import { cn } from '../../lib/cn'
import { getPreset } from '../../presets'
import { useEditorStore } from '../../store/editor-store'
import { Slider } from '../ui/slider'

export function AdjustPanel() {
  const presetId = useEditorStore((state) => state.presetId)
  const strength = useEditorStore((state) => state.strength)
  const manual = useEditorStore((state) => state.manual)
  const favorites = useEditorStore((state) => state.favorites)
  const setStrength = useEditorStore((state) => state.setStrength)
  const setEffectiveValue = useEditorStore((state) => state.setEffectiveValue)
  const resetAdjustments = useEditorStore((state) => state.resetAdjustments)
  const resetAll = useEditorStore((state) => state.resetAll)
  const toggleFavorite = useEditorStore((state) => state.toggleFavorite)

  const preset = getPreset(presetId)
  const effective = effectiveForPreset(preset, strength, manual)
  const custom = hasManualChanges(manual)
  const favorite = preset ? favorites.includes(preset.id) : false
  const canReset = Boolean(preset) || custom

  return (
    <aside className="thin-scrollbar flex h-full min-h-0 w-full flex-col overflow-y-auto border-studio-line/70 bg-studio lg:w-[320px] lg:shrink-0 lg:border-l">
      <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-3 sm:px-5">
        <div>
          <p className="font-display text-[22px] leading-none text-cream">Adjust</p>
          <p className="mt-1.5 text-[10px] font-semibold tracking-[0.16em] text-cream/35 uppercase">
            {custom ? 'Preset + custom tweaks' : preset ? 'Fine-tune the look' : 'Manual grading'}
          </p>
        </div>
        <button
          type="button"
          onClick={resetAdjustments}
          disabled={!canReset}
          className="pressable inline-flex items-center gap-1.5 rounded-full border border-studio-line px-2.5 py-1.5 text-[10px] font-semibold text-cream/55 hover:border-cream/20 hover:text-cream disabled:opacity-35"
        >
          <RotateCcw className="size-3" />
          Reset
        </button>
      </div>

      <div className="space-y-4 px-4 pb-5 sm:px-5">
        {preset ? (
          <div className="rounded-2xl border border-studio-line/80 bg-studio-raised/65 p-3">
            <div className="flex items-start gap-3">
              <span
                className="grain-overlay size-12 shrink-0 rounded-xl"
                style={{ background: `linear-gradient(140deg, ${preset.swatches[0]}, ${preset.swatches[1]} 55%, ${preset.swatches[2]})` }}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-cream">{preset.name}</p>
                    <p className="mt-0.5 truncate text-[10px] font-semibold tracking-[0.12em] text-cream/35 uppercase">{preset.familyName}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(preset.id)}
                    aria-label={favorite ? 'Remove from favorites' : 'Save to favorites'}
                    aria-pressed={favorite}
                    className={cn(
                      'pressable grid size-7 shrink-0 place-items-center rounded-full border',
                      favorite
                        ? 'border-tangerine/60 bg-tangerine text-white'
                        : 'border-studio-line text-cream/50 hover:text-cream',
                    )}
                  >
                    <Heart className="size-3.5" fill={favorite ? 'currentColor' : 'none'} />
                  </button>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-cream/40">{preset.note}</p>
              </div>
            </div>
            <Slider
              label="Preset strength"
              value={strength}
              min={0}
              max={1}
              step={0.01}
              displayValue={`${Math.round(strength * 100)}%`}
              hint="Lower the preset if it feels like too much."
              onValueChange={setStrength}
              className="mt-4"
            />
            <div className="mt-3 flex items-center justify-between">
              <button
                type="button"
                onClick={() => useEditorStore.getState().clearPreset()}
                className="text-[10px] font-semibold text-cream/35 transition-colors hover:text-cream/75"
              >
                Remove preset
              </button>
              {custom && <span className="text-[10px] font-semibold text-tangerine/80">Custom tweaks on</span>}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-studio-line bg-studio-raised/35 p-3.5">
            <p className="text-[12px] font-semibold text-cream/80">No preset selected</p>
            <p className="mt-1 text-[11px] leading-relaxed text-cream/40">
              Pick a look from the panel on the left, or shape this photo by hand with the sliders below.
            </p>
          </div>
        )}

        <div className="space-y-5">
          {ADJUSTMENT_GROUPS.map((group) => (
            <section key={group.id}>
              <h3 className="mb-2.5 text-[10px] font-bold tracking-[0.2em] text-cream/35 uppercase">{group.label}</h3>
              <div className="space-y-3.5">
                {group.keys.map((key) => {
                  const meta = ADJUSTMENT_META[key]
                  return (
                    <Slider
                      key={key}
                      label={meta.label}
                      value={effective[key]}
                      min={meta.min}
                      max={meta.max}
                      step={meta.step}
                      displayValue={formatAdjustmentValue(key, effective[key])}
                      hint={meta.hint}
                      onValueChange={(value) => setEffectiveValue(key, value)}
                    />
                  )
                })}
              </div>
            </section>
          ))}
        </div>

        <div className="flex items-center justify-between border-t border-studio-line/70 pt-4">
          <p className="text-[10px] text-cream/35">Edits are non-destructive. The original stays untouched.</p>
          <button
            type="button"
            onClick={resetAll}
            className="shrink-0 text-[10px] font-semibold text-cream/40 transition-colors hover:text-tangerine"
          >
            Reset everything
          </button>
        </div>
      </div>
    </aside>
  )
}
