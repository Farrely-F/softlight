import { useEffect, useMemo, useRef, useState } from 'react'
import { useMotionValueEvent, useReducedMotion, useScroll } from 'motion/react'
import { ADJUSTMENT_META, formatAdjustmentValue, scaleAdjustments } from '../../lib/adjustments'
import { getCropGeometry, getPreviewDimensions } from '../../lib/imaging/geometry'
import { WebGLRenderer } from '../../lib/imaging/renderer'
import { getPreset } from '../../presets'
import { SAMPLE_PHOTOS } from '../../lib/samples'
import { ADJUSTMENT_KEYS, DEFAULT_CROP, type AdjustmentKey, type CropState, type Preset } from '../../types'

/**
 * The peak of the landing page. One pinned stage, one WebGL canvas, three scenes.
 * Scroll position drives a before/after divider and the preset values; the canvas
 * is graded by the same shader the editor uses, so the numbers are real.
 */

const SCENES = [
  { photo: 'coast', preset: 'moody-cinematic' },
  { photo: 'food', preset: 'warm-golden-hour' },
  { photo: 'portrait', preset: 'film-warm-grain' },
] as const

const CROP: CropState = { ...DEFAULT_CROP, aspect: '4:5' }
const MOBILE_KEYS: AdjustmentKey[] = ['exposure', 'contrast', 'temperature', 'grain']

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const smooth = (edge0: number, edge1: number, x: number) => clamp01((x - edge0) / (edge1 - edge0))

interface RowNodes {
  pos: HTMLSpanElement | null
  neg: HTMLSpanElement | null
  value: HTMLSpanElement | null
}

interface SceneData {
  preset: Preset
  strength: number
  label: string
  src: string
  alt: string
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`Could not load ${src}`))
    img.src = src
  })
}

export function GradeStage() {
  const reduceMotion = useReducedMotion() ?? false
  const sectionRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const gradedRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const dividerRef = useRef<HTMLDivElement>(null)
  const strengthRef = useRef<HTMLSpanElement>(null)
  const rowRefs = useRef<Partial<Record<AdjustmentKey, RowNodes>>>({})
  const rowOf = (key: AdjustmentKey): RowNodes => (rowRefs.current[key] ??= { pos: null, neg: null, value: null })
  const rendererRef = useRef<WebGLRenderer | null>(null)
  const imagesRef = useRef<HTMLImageElement[]>([])
  const progressRef = useRef(0)
  const pendingRef = useRef<number | null>(null)
  const sceneRef = useRef(-1)
  const visibleRef = useRef(true)

  const [scene, setScene] = useState(0)
  const [ready, setReady] = useState(false)
  const [webgl, setWebgl] = useState(true)

  const scenes = useMemo<SceneData[]>(
    () =>
      SCENES.flatMap((entry) => {
        const preset = getPreset(entry.preset)
        const photo = SAMPLE_PHOTOS.find((sample) => sample.id === entry.photo)
        if (!preset || !photo) return []
        return [{ preset, strength: preset.recommendedStrength, label: photo.label, src: photo.src, alt: photo.alt }]
      }),
    [],
  )

  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end end'] })

  // Load the three photos together, then bring up one renderer for the whole stage.
  useEffect(() => {
    let cancelled = false
    void Promise.all(scenes.map((entry) => loadImage(entry.src)))
      .then((images) => {
        if (cancelled) return
        imagesRef.current = images
        const canvas = canvasRef.current
        if (!canvas) return
        try {
          rendererRef.current = new WebGLRenderer(canvas)
          setReady(true)
        } catch {
          setWebgl(false)
          setReady(true)
        }
      })
      .catch(() => {
        if (!cancelled) setWebgl(false)
      })
    return () => {
      cancelled = true
      rendererRef.current?.dispose(true)
      rendererRef.current = null
    }
  }, [scenes])

  const draw = () => {
    pendingRef.current = null
    if (!visibleRef.current && !reduceMotion) return
    const count = scenes.length
    const raw = reduceMotion ? 0 : progressRef.current
    const scaled = clamp01(raw) * count
    const index = Math.min(count - 1, Math.floor(scaled))
    const local = scaled - index

    const entry = scenes[index]
    if (!entry) return

    // Phases within a scene: dissolve in, divider sweep, hold, dissolve out.
    const sweep = reduceMotion ? 0.5 : easeInOut(smooth(0.14, 0.7, local))
    const fadeIn = index === 0 || reduceMotion ? 1 : smooth(0, 0.1, local)
    const fadeOut = index === count - 1 || reduceMotion ? 1 : 1 - smooth(0.92, 1, local)
    const opacity = Math.min(fadeIn, fadeOut)
    const zoom = reduceMotion ? 1 : 1.015 + local * 0.045

    if (sceneRef.current !== index) {
      sceneRef.current = index
      setScene(index)
    }

    const frame = frameRef.current
    if (frame) {
      frame.style.opacity = String(opacity)
      frame.style.transform = `scale(${zoom.toFixed(4)})`
    }

    const dividerX = 100 * (1 - sweep)
    if (gradedRef.current) gradedRef.current.style.clipPath = `inset(0 0 0 ${dividerX.toFixed(2)}%)`
    if (dividerRef.current) dividerRef.current.style.left = `${dividerX.toFixed(2)}%`

    // Readout: the preset's real parameters, scaled by strength and by how much of the frame is graded.
    const applied = scaleAdjustments(entry.preset.params, entry.strength)
    for (const key of ADJUSTMENT_KEYS) {
      const row = rowRefs.current[key]
      if (!row) continue
      const meta = ADJUSTMENT_META[key]
      const value = applied[key] * sweep
      if (row.value) row.value.textContent = formatAdjustmentValue(key, value)
      if (row.pos) row.pos.style.transform = `scaleX(${clamp01(Math.max(0, value) / meta.max).toFixed(4)})`
      if (row.neg) row.neg.style.transform = `scaleX(${clamp01(Math.max(0, -value) / Math.abs(meta.min)).toFixed(4)})`
    }
    if (strengthRef.current) strengthRef.current.textContent = `${Math.round(entry.strength * 100 * sweep)}%`

    // Real engine. Skipped if WebGL is unavailable; the CSS poster stays.
    const renderer = rendererRef.current
    const image = imagesRef.current[index]
    const canvas = canvasRef.current
    if (renderer && image && canvas) {
      try {
        renderer.setSource(image, image.naturalWidth, image.naturalHeight)
        const geometry = getCropGeometry(image.naturalWidth, image.naturalHeight, CROP)
        const { width, height } = getPreviewDimensions(geometry, 1100)
        renderer.render({
          sourceWidth: image.naturalWidth,
          sourceHeight: image.naturalHeight,
          targetWidth: width,
          targetHeight: height,
          crop: CROP,
          adjustments: applied,
        })
      } catch {
        setWebgl(false)
      }
    }
  }

  const schedule = () => {
    if (pendingRef.current !== null) return
    pendingRef.current = requestAnimationFrame(draw)
  }

  useMotionValueEvent(scrollYProgress, 'change', (value) => {
    progressRef.current = value
    schedule()
  })

  // Stop work while the stage is offscreen.
  useEffect(() => {
    const node = sectionRef.current
    if (!node || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => {
      visibleRef.current = entry.isIntersecting
      if (entry.isIntersecting) schedule()
    })
    observer.observe(node)
    return () => observer.disconnect()
    // schedule only touches refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Paint once when assets are ready, and again if the motion preference flips.
  useEffect(() => {
    if (!ready) return
    progressRef.current = scrollYProgress.get()
    sceneRef.current = -1
    schedule()
    return () => {
      if (pendingRef.current !== null) cancelAnimationFrame(pendingRef.current)
      pendingRef.current = null
    }
    // schedule/draw read refs; re-run only on readiness and motion preference
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, reduceMotion, scenes])

  const active = scenes[scene] ?? scenes[0]
  const posterFilter = 'saturate(.9) contrast(1.1) brightness(.92)'

  return (
    <section
      id="grade"
      ref={sectionRef}
      aria-labelledby="grade-heading"
      className="relative"
      style={reduceMotion ? undefined : { height: '460svh' }}
    >
      <div className={reduceMotion ? 'relative py-16' : 'sticky top-0 flex h-svh items-center overflow-hidden'}>
        <div className="mx-auto grid w-full max-w-[1400px] items-center gap-5 px-5 sm:px-8 md:grid-cols-[minmax(0,520px)_auto] md:justify-center md:gap-20 lg:px-12">
          <div className="order-2 min-w-0 md:order-1 md:max-w-[520px]">
            <h2 id="grade-heading" className="text-[26px] leading-[1.02] font-medium tracking-[-0.04em] text-cream sm:text-[34px] md:text-[44px]">
              Every look is just <span className="text-cream/40">eleven numbers.</span>
            </h2>
            <p className="mt-3 hidden max-w-[44ch] text-[14px] leading-[1.7] text-cream/60 md:block">
              This is the editor&rsquo;s own WebGL shader running on this page. The values on the right are the real preset, nothing is mocked.
            </p>

            <div className="mt-4 rounded-[16px] border border-white/10 bg-[#141414] p-3.5 md:mt-7 md:p-5" aria-live="off">
              <div className="flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[12px] text-cream/60">
                    <span className="size-1.5 rounded-full bg-[#4ade80]" />
                    {active.preset.familyName}
                  </p>
                  <p className="mt-1 truncate text-[20px] leading-none font-medium tracking-[-0.03em] text-cream md:text-[28px]">{active.preset.name}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[12px] text-cream/60">Strength</p>
                  <span ref={strengthRef} className="font-mono text-[18px] text-cream md:text-[22px]">
                    0%
                  </span>
                </div>
              </div>

              <ul className="mt-3 grid grid-cols-2 gap-x-5 gap-y-2.5 md:mt-5 md:grid-cols-1 md:gap-y-[7px]">
                {ADJUSTMENT_KEYS.map((key) => {
                  const meta = ADJUSTMENT_META[key]
                  const bipolar = meta.min < 0
                  const zero = bipolar ? 50 : 0
                  return (
                    <li key={key} className={MOBILE_KEYS.includes(key) ? '' : 'max-md:hidden'}>
                      <div className="flex items-baseline justify-between text-[12px] leading-none">
                        <span className="text-cream/70">{meta.label}</span>
                        <span
                          ref={(node) => {
                            rowOf(key).value = node
                          }}
                          className="font-mono text-cream"
                        >
                          0
                        </span>
                      </div>
                      <div className="relative mt-1.5 h-[3px] rounded-full bg-white/10" aria-hidden="true">
                        {bipolar && <span className="absolute inset-y-[-2px] left-1/2 w-px bg-white/25" />}
                        <span
                          ref={(node) => {
                            rowOf(key).pos = node
                          }}
                          className="absolute inset-y-0 origin-left rounded-full bg-cream will-change-transform"
                          style={{ left: `${zero}%`, width: `${100 - zero}%`, transform: 'scaleX(0)' }}
                        />
                        {bipolar && (
                          <span
                            ref={(node) => {
                              rowOf(key).neg = node
                            }}
                            className="absolute inset-y-0 left-0 w-1/2 origin-right rounded-full bg-[#4d9bea] will-change-transform"
                            style={{ transform: 'scaleX(0)' }}
                          />
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          </div>

          <div className="order-1 justify-self-center md:order-2">
            <div
              className="relative aspect-[4/5] h-[42svh] overflow-hidden rounded-[18px] border border-white/10 bg-[#0b0b0b] shadow-[0_40px_80px_-40px_rgba(0,0,0,.9)] md:h-[74svh] md:max-h-[760px]"
            >
              <div ref={frameRef} className="absolute inset-0 will-change-transform">
                <img key={active.src} src={active.src} alt={`${active.alt}, before grading`} className="absolute inset-0 size-full object-cover" />
                <div ref={gradedRef} className="absolute inset-0" style={{ clipPath: reduceMotion ? 'inset(0 0 0 50%)' : 'inset(0 0 0 100%)' }}>
                  {webgl ? (
                    <canvas ref={canvasRef} role="img" aria-label={`${active.alt}, graded with ${active.preset.name}`} className="size-full object-cover" />
                  ) : (
                    <img src={active.src} alt="" className="size-full object-cover" style={{ filter: posterFilter }} />
                  )}
                </div>
                <div
                  ref={dividerRef}
                  className="pointer-events-none absolute inset-y-0 w-px -translate-x-1/2 bg-cream/90"
                  style={{ left: reduceMotion ? '50%' : '100%' }}
                  aria-hidden="true"
                >
                  <span className="absolute left-1/2 top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-white/20 bg-[#0b0b0b]/80 text-[12px] text-cream backdrop-blur-sm">
                    ‹›
                  </span>
                </div>
              </div>
              <span className="pointer-events-none absolute left-3 top-3 rounded-md border border-white/10 bg-black/45 px-2 py-1 text-[12px] text-cream/85 backdrop-blur-sm">Original</span>
              <span className="pointer-events-none absolute right-3 top-3 rounded-md border border-white/10 bg-black/45 px-2 py-1 text-[12px] text-cream/85 backdrop-blur-sm">{active.preset.name}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
