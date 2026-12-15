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
    <aside className="thin-scrollbar flex h-full min-h-0 w-full flex-col overflow-y-auto rounded-[16px] border border-white/10 bg-[#1e1e1e] shadow-[0_24px_60px_-30px_rgba(0,0,0,.85)] lg:w-[300px] lg:shrink-0">
      <div className="flex items-center justify-between gap-3 px-3.5 pt-3.5 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-[#4d9bea]" aria-hidden="true" />
          <p className="text-[13px] font-medium leading-none text-cream">Adjust</p>
        </div>
        <button
          type="button"
          onClick={resetAdjustments}
          disabled={!canReset}
          className="pressable inline-flex items-center gap-1.5 rounded-[8px] border border-white/15 bg-[#242424] px-2 py-1.5 text-[10px] font-medium text-cream/65 hover:border-white/25 hover:text-cream disabled:opacity-50"
        >
          <RotateCcw className="size-3" />
          Reset
        </button>
      </div>

      <div className="space-y-4 px-3.5 pb-5">
        {preset ? (
          <div className="rounded-[12px] border border-white/10 bg-[#141414] p-3">
            <div className="flex items-start gap-3">
              <span
                className="size-11 shrink-0 rounded-[8px] border border-white/10"
                style={{ background: `linear-gradient(140deg, ${preset.swatches[0]}, ${preset.swatches[1]} 55%, ${preset.swatches[2]})` }}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-cream">{preset.name}</p>
                    <p className="mt-0.5 truncate font-mono text-[9px] tracking-[0.04em] text-cream/35 uppercase">{preset.familyName}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(preset.id)}
                    aria-label={favorite ? 'Remove from favorites' : 'Save to favorites'}
                    aria-pressed={favorite}
                    className={cn(
                      'pressable grid size-7 shrink-0 place-items-center rounded-full border',
                      favorite
                        ? 'border-[#f472d0]/60 bg-[#f472d0] text-[#0b0b0b]'
                        : 'border-white/10 text-cream/45 hover:text-cream',
                    )}
                  >
                    <Heart className="size-3.5" fill={favorite ? 'currentColor' : 'none'} />
                  </button>
                </div>
                <p className="mt-2 text-[12px] leading-relaxed text-cream/45">{preset.note}</p>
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
                className="text-[10px] font-medium text-cream/30 transition-colors hover:text-cream/75"
              >
                Remove preset
              </button>
              {custom && <span className="font-mono text-[9px] tracking-[0.04em] text-[#4ade80]">Custom tweaks</span>}
            </div>
          </div>
        ) : (
          <div className="rounded-[12px] border border-dashed border-white/10 bg-[#141414] p-3">
            <p className="text-[12px] font-medium text-cream/80">No preset selected</p>
            <p className="mt-1 text-[12px] leading-relaxed text-cream/45">
              Pick a look from the panel on the left, or shape this photo by hand with the sliders below.
            </p>
          </div>
        )}

        <div className="space-y-5">
          {ADJUSTMENT_GROUPS.map((group) => (
            <section key={group.id}>
              <h3 className="mb-2 font-mono text-[10px] tracking-[0.08em] text-cream/30 uppercase">{group.label}</h3>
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

        <div className="flex flex-col items-start gap-2 border-t border-white/10 pt-3">
          <p className="text-[11px] leading-relaxed text-cream/40">Edits are non-destructive. The original stays untouched.</p>
          <button
            type="button"
            onClick={resetAll}
            className="shrink-0 text-[11px] font-medium text-cream/45 transition-colors hover:text-cream"
          >
            Reset everything
          </button>
        </div>
      </div>
    </aside>
  )
}
