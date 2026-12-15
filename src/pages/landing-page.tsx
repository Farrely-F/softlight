import { useCallback, useRef, useState } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { ArrowUpRight, Check, Loader2, Play, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { SAMPLE_PHOTOS, type SamplePhoto } from '../lib/samples'
import { FEATURED_PRESETS } from '../presets'
import { useEditorStore } from '../store/editor-store'
import { Logo } from '../components/ui/logo'
import { EditorPreview } from '../components/landing/editor-preview'
import { SceneFooter } from '../components/landing/scene-footer'
import { GradeStage } from '../components/landing/grade-stage'
import { ScrollRead } from '../components/landing/scroll-read'
import { ScrollIn } from '../components/landing/scroll-in'

const FAMILY_FILTER: Record<string, string> = {
  clean: 'saturate(.92) contrast(.95) brightness(1.08)',
  warm: 'saturate(1.08) contrast(1.02) sepia(.14) brightness(1.04)',
  film: 'saturate(.86) contrast(.93) sepia(.24) brightness(1.03)',
  moody: 'saturate(.84) contrast(1.12) brightness(.88) hue-rotate(-6deg)',
  pastel: 'saturate(.82) contrast(.9) brightness(1.08) hue-rotate(6deg)',
}

export function LandingPage() {
  const inputRef = useRef<HTMLInputElement>(null)
  const heroRef = useRef<HTMLElement>(null)
  const [pending, setPending] = useState<string | null>(null)
  const reduceMotion = useReducedMotion() ?? false
  const { scrollYProgress: heroProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] })
  const copyY = useTransform(heroProgress, [0, 1], [0, 90])
  const copyOpacity = useTransform(heroProgress, [0, 0.75], [1, 0])
  const glowY = useTransform(heroProgress, [0, 1], [0, 220])

  const image = useEditorStore((state) => state.image)
  const loading = useEditorStore((state) => state.loading)
  const loadFile = useEditorStore((state) => state.loadFile)
  const loadSample = useEditorStore((state) => state.loadSample)
  const applyPreset = useEditorStore((state) => state.applyPreset)
  const setView = useEditorStore((state) => state.setView)

  const handleFile = useCallback(
    async (file: File) => {
      const ok = await loadFile(file)
      if (!ok) toast.error(useEditorStore.getState().error ?? 'That photo could not be opened.')
    },
    [loadFile],
  )

  const handleSample = async (sample: SamplePhoto) => {
    setPending(sample.id)
    const ok = await loadSample(sample.src, sample.filename)
    setPending(null)
    if (!ok) toast.error(useEditorStore.getState().error ?? 'That sample photo could not be opened.')
  }

  const tryLook = async (presetId: string, sample: SamplePhoto) => {
    setPending(presetId)
    if (!image) {
      const ok = await loadSample(sample.src, sample.filename)
      if (!ok) {
        setPending(null)
        toast.error(useEditorStore.getState().error ?? 'That sample photo could not be opened.')
        return
      }
    }
    applyPreset(presetId)
    setPending(null)
    setView('editor')
  }

  return (
    <div className="relative min-h-svh overflow-x-clip bg-studio text-cream">
      <input
        ref={inputRef}
        type="file"
        accept="image/*,.heic,.heif"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) void handleFile(file)
          event.target.value = ''
        }}
      />

      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <motion.div className="absolute inset-0" style={reduceMotion ? undefined : { y: glowY }}>
        <div className="absolute -top-40 right-[-96px] size-[520px] rounded-full bg-[radial-gradient(circle,rgba(244,114,208,.12),transparent_68%)] blur-2xl" />
        <div className="absolute left-[-160px] top-[420px] size-[560px] rounded-full bg-[radial-gradient(circle,rgba(77,155,234,.1),transparent_68%)] blur-2xl" />
        </motion.div>
        <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,.06)_1px,transparent_1.2px)] bg-[length:22px_22px] opacity-60" />
      </div>

      <header className="relative z-20 mx-auto flex w-full max-w-[1400px] items-center justify-between gap-4 px-5 py-5 sm:px-8 lg:px-12">
        <a href="#top" aria-label="Softlight home" className="rounded-full focus-visible:outline-offset-4">
          <Logo tone="light" />
        </a>
        <nav className="hidden items-center gap-1.5 md:flex" aria-label="Primary">
          <a href="#flow" className="rounded-[10px] border border-white/10 bg-white/[.04] px-3 py-2 text-[12px] font-medium text-cream transition-colors hover:bg-white/[.08]">
            Workflow
          </a>
          <a href="#looks" className="rounded-[10px] px-3 py-2 text-[12px] font-medium text-cream/45 transition-colors hover:text-cream">
            Looks
          </a>
          <a href="#privacy" className="rounded-[10px] px-3 py-2 text-[12px] font-medium text-cream/45 transition-colors hover:text-cream">
            Privacy
          </a>
        </nav>
        <button
          type="button"
          onClick={image ? () => setView('editor') : () => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-[10px] bg-cream px-3.5 py-2 text-[12px] font-medium text-studio transition-colors hover:bg-white"
        >
          {image ? 'Open editor' : 'Start a photo'}
          <ArrowUpRight className="size-3.5" />
        </button>
      </header>

      <main id="top" className="relative z-10">
        <section id="flow" ref={heroRef} className="mx-auto grid w-full max-w-[1400px] items-center gap-14 px-5 pt-10 pb-16 sm:px-8 lg:grid-cols-[.68fr_1.32fr] lg:gap-10 lg:px-12 lg:pt-16 lg:pb-20">
          <motion.div className="max-w-[620px]" style={reduceMotion ? undefined : { y: copyY, opacity: copyOpacity }}>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[.035] px-3 py-1.5 text-[11px] text-cream/55">
              <span className="size-1.5 rounded-full bg-[#e8e33a]" />
              <span>Photo</span>
              <span className="text-cream/25">→</span>
              <span className="size-1.5 rounded-full bg-[#4ade80]" />
              <span>Preset</span>
              <span className="text-cream/25">→</span>
              <span className="size-1.5 rounded-full bg-[#4d9bea]" />
              <span>Adjust</span>
              <span className="text-cream/25">→</span>
              <span className="size-1.5 rounded-full bg-[#f472d0]" />
              <span>Preview</span>
            </div>

            <h1 className="mt-6 text-[clamp(3.4rem,6.2vw,5.6rem)] leading-[0.86] font-medium tracking-[-0.055em] text-cream">
              Edit photos
              <br />
              <span className="text-cream/35">in flow.</span>
            </h1>

            <p className="mt-7 max-w-[46ch] text-[14px] leading-[1.75] text-cream/55 sm:text-[15px]">
              Drop a photo. Pick a feeling. Softlight turns the guesswork into three lazy steps and 120 looks that actually fit, then lets you fine-tune without a color-theory degree.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-[11px] bg-cream px-4 py-3 text-[13px] font-medium text-studio transition-colors hover:bg-white disabled:opacity-60"
              >
                {loading ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
                Choose a photo
              </button>
              <button
                type="button"
                onClick={() => void handleSample(SAMPLE_PHOTOS[0])}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-[11px] border border-white/10 bg-white/[.04] px-3.5 py-3 text-[13px] font-medium text-cream/75 transition-colors hover:border-white/20 hover:text-cream disabled:opacity-60"
              >
                <Play className="size-3.5" />
                Try the sample
              </button>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3 text-[11px] text-cream/35">
              <span>or start from</span>
              <div className="flex items-center gap-1.5">
                {SAMPLE_PHOTOS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => void handleSample(sample)}
                    disabled={loading}
                    aria-label={`Try the sample ${sample.label} photo`}
                    title={`Try ${sample.label}`}
                    className="relative size-9 overflow-hidden rounded-lg border border-white/10 transition-colors hover:border-white/30 disabled:opacity-60"
                  >
                    <img src={sample.src} alt="" className="size-full object-cover" />
                    {pending === sample.id && (
                      <span className="absolute inset-0 grid place-items-center bg-black/50">
                        <Loader2 className="size-3 animate-spin text-cream" />
                      </span>
                    )}
                  </button>
                ))}
              </div>
              <span className="hidden sm:inline">·</span>
              <span className="hidden items-center gap-1.5 sm:inline-flex">
                <Check className="size-3 text-[#4ade80]" />
                stays on your device
              </span>
            </div>
          </motion.div>

          <div className="min-w-0"><EditorPreview progress={heroProgress} still={reduceMotion} /></div>
        </section>

        <GradeStage />

        <section id="looks" className="border-y border-white/10 bg-white/[.018]">
          <div className="mx-auto w-full max-w-[1400px] px-5 py-14 sm:px-8 lg:px-12">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-[30px] leading-[1] font-medium tracking-[-0.04em] text-cream sm:text-[38px]">
                  Five starts from the library.
                </h2>
                <p className="mt-2 max-w-[48ch] text-[14px] leading-relaxed text-cream/50">
                  Tap one to open the coast sample with that look already applied. 120 looks across 10 families live inside the editor.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setView('editor')}
                className="inline-flex w-fit items-center gap-1.5 rounded-[10px] border border-white/10 px-3 py-2 text-[12px] font-medium text-cream/65 transition-colors hover:border-white/25 hover:text-cream"
              >
                Browse all looks
                <ArrowUpRight className="size-3.5" />
              </button>
            </div>

            <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {FEATURED_PRESETS.slice(0, 5).map((preset, index) => {
                const sample = SAMPLE_PHOTOS[index % SAMPLE_PHOTOS.length]
                const isPending = pending === preset.id
                return (
                  <ScrollIn key={preset.id}>
                  <button
                    type="button"
                    onClick={() => void tryLook(preset.id, sample)}
                    disabled={loading}
                    className="group w-full overflow-hidden rounded-[16px] border border-white/10 bg-[#1e1e1e] text-left transition-colors duration-200 hover:border-white/25 disabled:opacity-60"
                  >
                    <div className="relative aspect-[4/3] overflow-hidden bg-[#141414]">
                      <img
                        src={sample.src}
                        alt=""
                        className="size-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.03]"
                        style={{ filter: FAMILY_FILTER[preset.family] }}
                      />
                      <span className="absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-black/40 px-1.5 py-1 text-[10px] text-cream/80 backdrop-blur-sm">
                        <span className="size-1.5 rounded-full bg-[#4ade80]" />
                        {preset.familyName}
                      </span>
                      {isPending && (
                        <span className="absolute inset-0 grid place-items-center bg-black/45">
                          <Loader2 className="size-4 animate-spin text-cream" />
                        </span>
                      )}
                    </div>
                    <div className="px-3 py-3">
                      <p className="text-[13px] font-medium text-cream">{preset.name}</p>
                      <p className="mt-1 text-[12px] leading-relaxed text-cream/45">{preset.note}</p>
                    </div>
                  </button>
                  </ScrollIn>
                )
              })}
            </div>
          </div>
        </section>

        <ScrollRead
          lead={
            <h2 className="max-w-[17ch] text-[34px] leading-[0.95] font-medium tracking-[-0.045em] text-cream sm:text-[44px]">
              A quiet workspace. <span className="text-cream/40">Your camera roll stays yours.</span>
            </h2>
          }
          text="No account, no cloud, no uploads. Softlight runs in your browser, installs like an app, and keeps editing when your signal does not."
          after={
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="rounded-[16px] border border-white/10 bg-[#1e1e1e] p-4">
                <span className="inline-flex items-center gap-2 text-[12px] text-cream/60">
                  <span className="size-1.5 rounded-full bg-[#4ade80]" />
                  On-device
                </span>
                <p className="mt-3 text-[13px] leading-relaxed text-cream/70">Photos are decoded, previewed and exported in your browser.</p>
              </div>
              <div className="rounded-[16px] border border-white/10 bg-[#1e1e1e] p-4">
                <span className="inline-flex items-center gap-2 text-[12px] text-cream/60">
                  <span className="size-1.5 rounded-full bg-[#4d9bea]" />
                  AI optional
                </span>
                <p className="mt-3 text-[13px] leading-relaxed text-cream/70">The guided picks work offline. Point it at any OpenAI-compatible vision endpoint if you want a second opinion.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 pt-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  disabled={loading}
                  className="inline-flex items-center gap-2 rounded-[11px] bg-cream px-4 py-3 text-[13px] font-medium text-studio transition-colors hover:bg-white disabled:opacity-60"
                >
                  <Upload className="size-4" />
                  Choose a photo
                </button>
                <button
                  type="button"
                  onClick={() => void handleSample(SAMPLE_PHOTOS[0])}
                  disabled={loading}
                  className="inline-flex items-center gap-2 rounded-[11px] border border-white/10 bg-white/[.04] px-3.5 py-3 text-[13px] font-medium text-cream/75 transition-colors hover:border-white/20 hover:text-cream disabled:opacity-60"
                >
                  <Play className="size-3.5" />
                  Try the sample
                </button>
              </div>
            </div>
          }
        />
      </main>

      <SceneFooter
        hasPhoto={Boolean(image)}
        onChoose={() => inputRef.current?.click()}
        onSample={() => void handleSample(SAMPLE_PHOTOS[0])}
        onOpenEditor={() => setView('editor')}
      />

      {loading && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 backdrop-blur-sm">
          <div className="inline-flex items-center gap-2.5 rounded-[12px] border border-white/10 bg-[#1e1e1e] px-4 py-3 text-[12px] text-cream shadow-2xl">
            <Loader2 className="size-4 animate-spin text-[#4d9bea]" />
            Opening your photo…
          </div>
        </div>
      )}
    </div>
  )
}
