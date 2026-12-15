import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { motion, type MotionValue, useTransform } from 'motion/react'
import { ArrowLeft, Compass, Crop, Download, Eye, Grid2X2, Heart, History, ImagePlus, Pipette, RotateCcw, ArrowUp } from 'lucide-react'
import { ADJUSTMENT_GROUPS, ADJUSTMENT_META, NEUTRAL_ADJUSTMENTS, effectiveForPreset, formatAdjustmentValue } from '../../lib/adjustments'
import { cn } from '../../lib/cn'
import { getCropGeometry, getPreviewDimensions } from '../../lib/imaging/geometry'
import { WebGLRenderer } from '../../lib/imaging/renderer'
import { PHOTO_TYPES, VIBES, recommendPresets } from '../../lib/recommendations'
import { SAMPLE_PHOTOS } from '../../lib/samples'
import { Logo } from '../ui/logo'
import { LensIcon } from '../ui/lens-icon'
import { PresetCard } from '../ui/preset-card'
import { Slider } from '../ui/slider'
import { DEFAULT_CROP, type Preset, type Vibe } from '../../types'

/**
 * A faithful miniature of the editor, built from the app's own pieces: the real
 * Logo, PresetCard and Slider components, the real recommendation engine and the
 * real preset data. Photos are graded once by the same WebGL shader the editor
 * uses. It is laid out at the editor's desktop size and scaled to fit.
 */

const FULL = { width: 1120, height: 650 }
const COMPACT = { width: 400, height: 560 }

const VIBE_DOTS: Record<Vibe, string> = {
  clean: '#c9d8d2',
  warm: '#d2a692',
  film: '#b68a5b',
  moody: '#4d6a95',
  pastel: '#c9d8f0',
  bw: '#8f8d88',
  vivid: '#4d9bea',
}

const PHOTO = SAMPLE_PHOTOS[0]
const WARM_FILTER = 'saturate(1.08) contrast(1.02) sepia(.14) brightness(1.04)'

interface Graded {
  hero: string | null
  thumbs: Record<string, string>
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('image'))
    img.src = src
  })
}

/** Render the hero photo and the three thumbnails with the real shader, then release the context. */
async function gradeAll(presets: Preset[], selected: Preset, strength: number, signal: { cancelled: boolean }): Promise<Graded> {
  const image = await loadImage(PHOTO.src)
  if (signal.cancelled) return { hero: null, thumbs: {} }
  const canvas = document.createElement('canvas')
  const renderer = new WebGLRenderer(canvas, { preserveDrawingBuffer: true })
  try {
    renderer.setSource(image, image.naturalWidth, image.naturalHeight)
    const geometry = getCropGeometry(image.naturalWidth, image.naturalHeight, DEFAULT_CROP)
    const draw = (preset: Preset, level: number, maxSide: number) => {
      const { width, height } = getPreviewDimensions(geometry, maxSide)
      renderer.render({
        sourceWidth: image.naturalWidth,
        sourceHeight: image.naturalHeight,
        targetWidth: width,
        targetHeight: height,
        crop: DEFAULT_CROP,
        adjustments: effectiveForPreset(preset, level, NEUTRAL_ADJUSTMENTS),
      })
      return canvas.toDataURL('image/jpeg', 0.88)
    }
    const thumbs: Record<string, string> = {}
    for (const preset of presets) thumbs[preset.id] = draw(preset, preset.recommendedStrength, 420)
    return { hero: draw(selected, strength, 900), thumbs }
  } finally {
    renderer.dispose(true)
  }
}

export function EditorPreview({ progress, still }: { progress: MotionValue<number>; still: boolean }) {
  const outerRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [graded, setGraded] = useState<Graded>({ hero: null, thumbs: {} })

  const compact = width > 0 && width < 560
  const size = compact ? COMPACT : FULL
  const scale = width > 0 ? width / size.width : 1

  const picks = useMemo(() => recommendPresets({ photoType: 'landscape', vibe: 'warm', count: 3 }), [])
  const preset = picks[0]
  const strength = preset.recommendedStrength
  const effective = useMemo(() => effectiveForPreset(preset, strength, NEUTRAL_ADJUSTMENTS), [preset, strength])

  useLayoutEffect(() => {
    const node = outerRef.current
    if (!node) return
    const measure = () => setWidth(node.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const signal = { cancelled: false }
    gradeAll(picks, preset, strength, signal)
      .then((result) => {
        if (!signal.cancelled) setGraded(result)
      })
      .catch(() => {
        // WebGL unavailable: the CSS-filtered photo stays in place.
      })
    return () => {
      signal.cancelled = true
    }
  }, [picks, preset, strength])

  // Depth: the preview card and prompt bar ride nearer than the panels.
  const panelY = useTransform(progress, [0, 1], [0, 18])
  const cardY = useTransform(progress, [0, 1], [0, -34])
  const barY = useTransform(progress, [0, 1], [0, -64])
  const layer = (y: MotionValue<number>) => (still || compact ? undefined : { y })

  const heroSrc = graded.hero ?? PHOTO.src
  const heroFilter = graded.hero ? undefined : WARM_FILTER
  const photoHeight = compact ? 300 : 388

  return (
    <div ref={outerRef} className="w-full" style={{ height: width > 0 ? size.height * scale : undefined, minHeight: width > 0 ? undefined : 320 }}>
      <div
        inert
        role="img"
        aria-label="The Softlight editor with the Golden Hour preset applied to a coast photo: guided presets on the left, the photo in the middle, adjustment sliders on the right."
        className="pointer-events-none relative flex origin-top-left select-none flex-col overflow-hidden rounded-[22px] border border-white/10 bg-[#090808] text-cream shadow-[0_50px_100px_-50px_rgba(0,0,0,.95)]"
        style={{ width: size.width, height: size.height, transform: `scale(${scale})` }}
      >
        <header className="relative z-20 grid h-16 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3 bg-[#090808] px-4">
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-[8px] border border-white/10 bg-[#1e1e1e] text-cream/55">
              <ArrowLeft className="size-3.5" />
            </span>
            <Logo tone="light" markOnly />
            {!compact && (
              <span className="inline-flex items-center gap-1.5 rounded-[8px] border border-white/10 bg-[#1e1e1e] px-2.5 py-1.5 text-[11px] font-medium text-cream">
                <span className="size-1.5 rounded-full bg-[#4ade80]" />
                Workflow
              </span>
            )}
          </div>
          <div className="flex flex-col items-center gap-1">
            <span className="inline-flex items-center gap-2 rounded-[8px] border border-white/10 bg-[#1e1e1e] px-2.5 py-1.5 text-[11px] font-medium text-cream">
              <span className="size-3 rounded-[3px] border border-white/10 bg-[#141414]" />
              {PHOTO.filename}
            </span>
            <p className="font-mono text-[9px] tracking-[0.02em] text-cream/25">photo preset workflow v.1</p>
          </div>
          <div className="flex items-center justify-end gap-2">
            {!compact && (
              <>
                <span className="grid size-8 place-items-center rounded-[8px] border border-white/10 bg-[#1e1e1e] text-cream/55">
                  <ImagePlus className="size-3.5" />
                </span>
                <span className="grid size-8 place-items-center rounded-[8px] border border-white/10 bg-[#1e1e1e] text-cream/55">
                  <History className="size-3.5" />
                </span>
                <span className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[#f472d0]/25 bg-[#f472d0]/10 px-2.5 text-[#f472d0]">
                  <LensIcon className="size-3.5" />
                  <span className="text-[11px] font-medium">AI agent</span>
                </span>
                <span className="grid size-8 place-items-center rounded-[8px] border border-white/10 bg-[#1e1e1e] text-cream/55">
                  <RotateCcw className="size-3.5" />
                </span>
              </>
            )}
            <span className="inline-flex h-8 items-center gap-1.5 rounded-[9px] bg-cream px-3 text-[11px] font-medium text-studio">
              <Download className="size-3.5" />
              Export
            </span>
          </div>
        </header>

        <div className="studio-texture flex min-h-0 flex-1 gap-3 p-3">
          {!compact && (
            <motion.aside style={layer(panelY)} className="flex h-full w-[336px] shrink-0 flex-col overflow-hidden rounded-[16px] border border-white/10 bg-[#1e1e1e] shadow-[0_24px_60px_-30px_rgba(0,0,0,.85)]">
              <div className="flex items-center justify-between gap-3 px-3.5 pt-3.5 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-[#4ade80]" />
                  <p className="text-[13px] leading-none font-medium text-cream">Presets</p>
                </div>
                <span className="font-mono text-[10px] tracking-[0.03em] text-cream/30">120 / 10</span>
              </div>
              <div className="mx-3 mb-2 grid grid-cols-2 gap-1 rounded-[10px] border border-white/10 bg-[#141414] p-1">
                <Tab active icon={<Compass className="size-3.5" />}>
                  Guided
                </Tab>
                <Tab icon={<Grid2X2 className="size-3.5" />}>Library</Tab>
              </div>
              <div className="min-h-0 flex-1 space-y-4 overflow-hidden p-3.5 [mask-image:linear-gradient(to_bottom,#000_86%,transparent)]">
                <section>
                  <StepLabel label="Photo" dot="#e8e33a" />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {PHOTO_TYPES.map((item) => (
                      <Chip key={item.id} active={item.id === 'landscape'}>
                        {item.label}
                      </Chip>
                    ))}
                  </div>
                </section>
                <section>
                  <StepLabel label="Mood" dot="#4ade80" />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {VIBES.map((item) => (
                      <Chip key={item.id} active={item.id === 'warm'}>
                        <span className="size-1.5 rounded-full" style={{ background: VIBE_DOTS[item.id] }} />
                        {item.label}
                      </Chip>
                    ))}
                  </div>
                  <p className="mt-2 text-[12px] text-cream/40">Golden, sunlit, inviting.</p>
                </section>
                <section>
                  <div className="flex items-center justify-between gap-3">
                    <StepLabel label="Three starts" dot="#f472d0" />
                    <span className="font-mono text-[10px] tracking-[0.04em] text-cream/30 uppercase">Landscape · Warm</span>
                  </div>
                  <div className="mt-2.5 space-y-2">
                    {picks.map((item, index) => (
                      <PresetCard key={item.id} preset={item} size="large" selected={index === 0} thumbnail={graded.thumbs[item.id] ?? null} onSelect={noop} onToggleFavorite={noop} />
                    ))}
                  </div>
                </section>
              </div>
            </motion.aside>
          )}

          <section className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-2 pt-2 pb-1 font-mono text-[10px] tracking-[0.05em] text-cream/35 uppercase">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-[#f472d0]" />
                Preview
              </span>
              <span className="text-cream/25">1600 × 2400</span>
            </div>
            <div className="relative flex min-h-0 flex-1 items-center justify-center p-2">
              <div className="flex flex-col items-center">
                <motion.div style={layer(cardY)} className="relative rounded-[18px] border border-white/10 bg-[#1e1e1e] p-2 shadow-[0_26px_60px_-28px_rgba(199,90,80,.42),0_18px_40px_-24px_rgba(77,155,234,.34)]">
                  <div className="relative overflow-hidden rounded-[14px] bg-[#141414]">
                    <img src={heroSrc} alt="" draggable={false} className="block w-auto" style={{ height: photoHeight, filter: heroFilter }} />
                    <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/65 to-transparent" />
                    <div className="absolute bottom-2.5 left-3 text-cream">
                      <p className="text-[11px] leading-none font-medium">Final result</p>
                      <p className="mt-1.5 font-mono text-[9px] text-cream/60">
                        {preset.name} · {Math.round(strength * 100)}%
                      </p>
                    </div>
                  </div>
                </motion.div>
                <div className="mt-2 flex items-center gap-1.5 rounded-[10px] border border-white/10 bg-[#1e1e1e] p-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-white/10 bg-[#141414] px-2 py-1.5 text-[10px] font-medium text-cream/55">
                    <Eye className="size-3" />
                    Hold to compare
                  </span>
                  <span className="h-4 w-px bg-white/10" />
                  <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-white/10 bg-[#141414] px-2 py-1.5 text-[10px] font-medium text-cream/55">
                    <Crop className="size-3" />
                    Crop
                  </span>
                </div>
              </div>
            </div>
            <motion.div style={layer(barY)} className="relative mx-auto mb-2 w-full max-w-[34rem] shrink-0 px-4">
              <div className="flex items-center gap-2 rounded-[16px] border border-white/10 bg-[#1b1b1b] p-1.5 pl-3 shadow-[0_18px_40px_-20px_rgba(0,0,0,.9)]">
                <span className="grid size-9 shrink-0 place-items-center rounded-[10px] text-cream/60">
                  <Pipette className="size-4" />
                </span>
                <span className="min-w-0 flex-1 truncate text-[13px] text-cream/40">Set up AI to edit with words</span>
                <span className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[12px] bg-[#4ade80] px-3.5 text-[13px] font-semibold text-[#06210f]">
                  <ArrowUp className="size-4" />
                  Set up
                </span>
              </div>
            </motion.div>
          </section>

          {!compact && (
            <motion.aside style={layer(panelY)} className="flex h-full w-[300px] shrink-0 flex-col overflow-hidden rounded-[16px] border border-white/10 bg-[#1e1e1e] shadow-[0_24px_60px_-30px_rgba(0,0,0,.85)]">
              <div className="flex items-center justify-between gap-3 px-3.5 pt-3.5 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-[#4d9bea]" />
                  <p className="text-[13px] leading-none font-medium text-cream">Adjust</p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-[8px] border border-white/15 bg-[#242424] px-2 py-1.5 text-[10px] font-medium text-cream/65">
                  <RotateCcw className="size-3" />
                  Reset
                </span>
              </div>
              <div className="min-h-0 flex-1 space-y-4 overflow-hidden px-3.5 pb-5 [mask-image:linear-gradient(to_bottom,#000_88%,transparent)]">
                <div className="rounded-[12px] border border-white/10 bg-[#141414] p-3">
                  <div className="flex items-start gap-3">
                    <span
                      className="size-11 shrink-0 rounded-[8px] border border-white/10"
                      style={{ background: `linear-gradient(140deg, ${preset.swatches[0]}, ${preset.swatches[1]} 55%, ${preset.swatches[2]})` }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-medium text-cream">{preset.name}</p>
                          <p className="mt-0.5 truncate font-mono text-[9px] tracking-[0.04em] text-cream/35 uppercase">{preset.familyName}</p>
                        </div>
                        <span className="grid size-7 shrink-0 place-items-center rounded-full border border-white/10 text-cream/45">
                          <Heart className="size-3.5" />
                        </span>
                      </div>
                      <p className="mt-2 text-[12px] leading-relaxed text-cream/45">{preset.note}</p>
                    </div>
                  </div>
                  <Slider label="Preset strength" value={strength} min={0} max={1} step={0.01} displayValue={`${Math.round(strength * 100)}%`} onValueChange={noop} className="mt-4" />
                </div>
                {ADJUSTMENT_GROUPS.slice(0, 2).map((group) => (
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
                            onValueChange={noop}
                          />
                        )
                      })}
                    </div>
                  </section>
                ))}
              </div>
            </motion.aside>
          )}
        </div>
      </div>
    </div>
  )
}

function noop() {}

function Tab({ active, icon, children }: { active?: boolean; icon: ReactNode; children: ReactNode }) {
  return (
    <span className={cn('flex items-center justify-center gap-1.5 rounded-[8px] px-3 py-1.5 text-[11px] font-medium', active ? 'border border-white/10 bg-[#2a2a2a] text-cream' : 'text-cream/40')}>
      {icon}
      {children}
    </span>
  )
}

function StepLabel({ label, dot }: { label: string; dot: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="size-1.5 rounded-full" style={{ background: dot }} />
      <h3 className="font-mono text-[10px] tracking-[0.08em] text-cream/45 uppercase">{label}</h3>
    </div>
  )
}

function Chip({ active, children }: { active?: boolean; children: ReactNode }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-[8px] border px-2 py-1.5 text-[11px] font-medium', active ? 'border-cream bg-cream text-studio' : 'border-white/10 bg-[#141414] text-cream/55')}>
      {children}
    </span>
  )
}
