import { useRef, useState, type CSSProperties, type DragEvent, type ReactNode } from 'react'
import { ArrowRight, ArrowUpRight, Code2, Loader2, ShieldCheck, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { Logo } from '../components/ui/logo'
import { FAMILIES, PRESETS } from '../presets'
import { assetUrl, SAMPLE_PHOTOS, type SamplePhoto } from '../lib/samples'
import { useEditorStore } from '../store/editor-store'

const REPO_URL = (import.meta.env.VITE_REPO_URL as string | undefined)?.trim()

export function LandingPage() {
  const inputRef = useRef<HTMLInputElement>(null)
  const dragDepth = useRef(0)
  const [dragging, setDragging] = useState(false)
  const [pendingSample, setPendingSample] = useState<string | null>(null)

  const image = useEditorStore((state) => state.image)
  const loading = useEditorStore((state) => state.loading)
  const loadFile = useEditorStore((state) => state.loadFile)
  const loadSample = useEditorStore((state) => state.loadSample)
  const setView = useEditorStore((state) => state.setView)
  const applyPreset = useEditorStore((state) => state.applyPreset)

  const handleFile = async (file: File) => {
    const ok = await loadFile(file)
    if (!ok) toast.error(useEditorStore.getState().error ?? 'That photo could not be opened.')
  }

  const handleSample = async (sample: SamplePhoto) => {
    setPendingSample(sample.id)
    const ok = await loadSample(sample.src, sample.filename)
    setPendingSample(null)
    if (!ok) toast.error(useEditorStore.getState().error ?? 'That sample photo could not be opened.')
  }

  const handleFamily = async (familyId: string) => {
    const featured = PRESETS.find((preset) => preset.family === familyId && preset.featured) ?? PRESETS.find((preset) => preset.family === familyId)
    if (!image) {
      setPendingSample('coast')
      const ok = await loadSample(assetUrl('samples/coast.jpg'), 'coast.jpg')
      setPendingSample(null)
      if (!ok) {
        toast.error(useEditorStore.getState().error ?? 'That sample photo could not be opened.')
        return
      }
    }
    if (featured) applyPreset(featured.id)
    setView('editor')
  }

  const openEditor = () => setView('editor')

  const hasFiles = (event: DragEvent<HTMLDivElement>) => event.dataTransfer.types.includes('Files')

  const handleDragEnter = (event: DragEvent<HTMLDivElement>) => {
    if (!hasFiles(event)) return
    event.preventDefault()
    dragDepth.current += 1
    setDragging(true)
  }

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!hasFiles(event)) return
    event.preventDefault()
  }

  const handleDragLeave = () => {
    dragDepth.current = Math.max(0, dragDepth.current - 1)
    if (dragDepth.current === 0) setDragging(false)
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    dragDepth.current = 0
    setDragging(false)
    const file = event.dataTransfer.files?.[0]
    if (file) void handleFile(file)
  }

  return (
    <div
      className="grain-overlay relative min-h-svh overflow-hidden bg-paper text-ink"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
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

      <header className="relative z-30 mx-auto flex w-full max-w-[1400px] items-center justify-between gap-4 px-5 py-5 sm:px-8 lg:px-12">
        <a href="#top" aria-label="Softlight home" className="rounded-full focus-visible:outline-offset-4">
          <Logo />
        </a>
        <nav className="hidden items-center gap-7 text-[12px] font-semibold text-ink/55 md:flex" aria-label="Primary">
          <a href="#how-it-works" className="transition-colors hover:text-ink">
            How it works
          </a>
          <a href="#presets" className="transition-colors hover:text-ink">
            Presets
          </a>
          <a href="#privacy" className="transition-colors hover:text-ink">
            Privacy
          </a>
        </nav>
        <button
          type="button"
          onClick={image ? openEditor : () => inputRef.current?.click()}
          className="pressable inline-flex items-center gap-1.5 rounded-full border border-ink/15 bg-paper-raised/70 px-4 py-2 text-xs font-bold text-ink hover:border-ink/30"
        >
          {image ? 'Open editor' : 'Start a photo'}
          <ArrowUpRight className="size-3.5" />
        </button>
      </header>

      <main id="top" className="relative z-10">
        <section className="mx-auto grid w-full max-w-[1400px] gap-8 px-5 pt-8 pb-20 sm:px-8 sm:pt-12 lg:min-h-[calc(100svh-88px)] lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-4 lg:px-12 lg:pb-16">
          <div className="max-w-[690px]">
            <p className="reveal flex items-center gap-2.5 text-[10px] font-bold tracking-[0.22em] text-ink/45 uppercase" style={{ animationDelay: '60ms' }}>
              <span className="h-px w-8 bg-tangerine" />
              Open-source photo presets studio
            </p>

            <h1 className="mt-5 font-display text-[clamp(3.45rem,8.8vw,6.9rem)] leading-[0.87] font-semibold tracking-[-0.055em] text-ink">
              <span className="reveal block" style={{ animationDelay: '120ms' }}>
                Good light,
              </span>
              <span className="reveal block pl-[0.05em]" style={{ animationDelay: '200ms' }}>
                without the
              </span>
              <span className="reveal block text-tangerine italic" style={{ animationDelay: '280ms' }}>
                guesswork.
              </span>
            </h1>

            <p className="reveal mt-7 max-w-[43ch] text-[15px] leading-[1.75] text-ink/65 sm:text-base" style={{ animationDelay: '360ms' }}>
              Drop a photo. Answer two small questions. Get three looks that actually suit it — then make it
              yours with 120 original presets and honest sliders. No color-theory degree required.
            </p>

            <div className="reveal mt-8 flex flex-wrap items-center gap-3" style={{ animationDelay: '440ms' }}>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={loading}
                className="pressable group inline-flex items-center gap-3 rounded-full bg-ink py-2 pr-3 pl-6 text-sm font-bold text-paper shadow-[0_16px_36px_-20px_rgba(22,21,18,0.9)] hover:bg-ink-soft disabled:opacity-60"
              >
                Choose a photo
                <span className="grid size-8 place-items-center rounded-full bg-tangerine text-white transition-transform duration-200 ease-[var(--ease-out)] group-hover:rotate-45">
                  {loading ? <Loader2 className="size-4 animate-spin" /> : <ArrowUpRight className="size-4" />}
                </span>
              </button>
              {image ? (
                <button
                  type="button"
                  onClick={openEditor}
                  className="pressable inline-flex items-center gap-1.5 rounded-full border border-ink/15 px-4 py-2.5 text-xs font-bold text-ink/70 hover:border-ink/30 hover:text-ink"
                >
                  Continue editing
                  <ArrowRight className="size-3.5" />
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="pl-1 text-[11px] font-semibold text-ink/40">or try</span>
                  {SAMPLE_PHOTOS.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => void handleSample(sample)}
                      disabled={loading}
                      aria-label={`Try the sample ${sample.label} photo`}
                      title={`Try ${sample.label}`}
                      className="pressable relative size-11 overflow-hidden rounded-full border-2 border-paper-raised shadow-[0_4px_14px_-6px_rgba(22,21,18,0.5)] hover:z-10 disabled:opacity-60"
                    >
                      <img src={sample.src} alt="" className="size-full object-cover" />
                      {pendingSample === sample.id && (
                        <span className="absolute inset-0 grid place-items-center bg-ink/45 text-paper">
                          <Loader2 className="size-3.5 animate-spin" />
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="reveal mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-semibold text-ink/45" style={{ animationDelay: '520ms' }}>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="size-3.5 text-sage" />
                Stays on your device
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="size-3.5 text-tangerine" />
                AI assist optional
              </span>
              <span>120 presets · 10 moods</span>
            </div>
          </div>

          <HeroCollage onSample={handleSample} pendingSample={pendingSample} />
        </section>

        <section id="how-it-works" className="border-y border-ink/10 bg-paper-raised/70">
          <div className="mx-auto w-full max-w-[1400px] px-5 py-16 sm:px-8 lg:px-12 lg:py-20">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-[10px] font-bold tracking-[0.22em] text-tangerine uppercase">The whole process</p>
                <h2 className="mt-3 max-w-[15ch] font-display text-4xl leading-[0.95] tracking-[-0.035em] text-ink sm:text-5xl">
                  Three small steps. <span className="italic">One good feed.</span>
                </h2>
              </div>
              <p className="max-w-[34ch] text-sm leading-relaxed text-ink/55">
                Softlight is built for taste, not terminology. If a photo looks right, it is right.
              </p>
            </div>

            <ol className="mt-10 grid gap-x-8 gap-y-8 border-t border-ink/15 pt-6 sm:grid-cols-3">
              <HowStep number="01" title="Drop a photo" copy="JPG, PNG, WebP, or an iPhone HEIC. It opens straight in your browser — nothing is uploaded." />
              <HowStep number="02" title="Pick a feeling" copy="Tell us what the photo is and the mood you want. We shortlist three different looks that fit." />
              <HowStep number="03" title="Make it yours" copy="Lower the strength, nudge a slider, crop for the feed, and export. The original is never touched." />
            </ol>
          </div>
        </section>

        <section id="presets" className="mx-auto w-full max-w-[1400px] px-5 py-20 sm:px-8 lg:px-12 lg:py-24">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[10px] font-bold tracking-[0.22em] text-tangerine uppercase">The library</p>
              <h2 className="mt-3 max-w-[16ch] font-display text-4xl leading-[0.95] tracking-[-0.035em] text-ink sm:text-5xl">
                Ten moods. <span className="italic">One hundred and twenty starts.</span>
              </h2>
            </div>
            <p className="max-w-[34ch] text-sm leading-relaxed text-ink/55">
              Tap a family to try it on the coast sample. Every preset is parametric, so it adapts to your photo instead of pasting a fixed look.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {FAMILIES.map((family) => (
              <button
                key={family.id}
                type="button"
                onClick={() => void handleFamily(family.id)}
                disabled={loading}
                className="pressable group overflow-hidden rounded-[1.35rem] border border-ink/10 bg-paper-raised p-2.5 text-left shadow-[0_14px_30px_-26px_rgba(22,21,18,0.6)] hover:border-ink/20 hover:shadow-[0_20px_36px_-24px_rgba(22,21,18,0.5)] disabled:opacity-60"
              >
                <div
                  className="grain-overlay relative h-24 overflow-hidden rounded-[0.9rem]"
                  style={{ background: `linear-gradient(140deg, ${family.colors[0]} 0%, ${family.colors[1]} 52%, ${family.colors[2]} 100%)` }}
                >
                  <span className="absolute inset-0 bg-[radial-gradient(circle_at_25%_10%,rgba(255,255,255,0.5),transparent_42%)]" />
                  <span className="absolute right-2 bottom-2 rounded-full bg-paper/75 px-1.5 py-0.5 text-[9px] font-bold tracking-[0.12em] text-ink/60 uppercase backdrop-blur-sm">
                    {family.count} looks
                  </span>
                </div>
                <div className="flex items-start justify-between gap-2 px-1 pt-3 pb-1">
                  <div>
                    <p className="font-display text-[21px] leading-tight font-semibold tracking-[-0.02em] text-ink">{family.name}</p>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-ink/50">{family.blurb}</p>
                  </div>
                  <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border border-ink/10 text-ink/40 transition-[border-color,background-color,color] duration-200 ease-[var(--ease-out)] group-hover:border-tangerine/40 group-hover:bg-tangerine group-hover:text-white">
                    <ArrowUpRight className="size-3.5" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section id="privacy" className="studio-texture relative overflow-hidden text-cream">
          <div className="pointer-events-none absolute -top-24 right-[-8%] size-[420px] rounded-full border border-cream/10" aria-hidden="true" />
          <div className="pointer-events-none absolute -bottom-32 left-[-10%] size-[520px] rounded-full border border-cream/8" aria-hidden="true" />
          <div className="relative mx-auto grid w-full max-w-[1400px] gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:px-12 lg:py-24">
            <div>
              <p className="text-[10px] font-bold tracking-[0.22em] text-tangerine uppercase">Quiet by design</p>
              <h2 className="mt-4 max-w-[15ch] font-display text-4xl leading-[0.95] tracking-[-0.035em] sm:text-5xl">
                A quiet little darkroom for your <span className="text-tangerine italic">camera roll.</span>
              </h2>
              <p className="mt-5 max-w-[42ch] text-sm leading-relaxed text-cream/55">
                No account, no cloud, no “sign up to export.” Softlight runs in the browser, installs like an app, and keeps editing even when your signal does not.
              </p>
            </div>
            <div className="grid gap-3">
              <PrivacyCard
                icon={<ShieldCheck className="size-4" />}
                title="Your camera roll stays yours."
                copy="All processing happens on-device. Nothing is uploaded, and there is no tracking or analytics."
              />
              <PrivacyCard
                icon={<Sparkles className="size-4" />}
                title="AI is a guest, not the host."
                copy="The two-question guide and all 120 presets work offline. Bring a free Gemini key only if you want a second opinion — it never blocks the main flow."
              />
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-[1400px] px-5 py-20 text-center sm:px-8 lg:px-12 lg:py-24">
          <p className="text-[10px] font-bold tracking-[0.22em] text-tangerine uppercase">Your next post is in there</p>
          <h2 className="mx-auto mt-4 max-w-[15ch] font-display text-5xl leading-[0.9] tracking-[-0.045em] text-ink sm:text-6xl">
            Pick a photo. <span className="italic">Find its light.</span>
          </h2>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={loading}
            className="pressable mt-8 inline-flex items-center gap-3 rounded-full bg-ink py-2 pr-3 pl-6 text-sm font-bold text-paper hover:bg-ink-soft disabled:opacity-60"
          >
            Start with a photo
            <span className="grid size-8 place-items-center rounded-full bg-tangerine text-white">
              <ArrowUpRight className="size-4" />
            </span>
          </button>
        </section>
      </main>

      <footer className="relative z-10 border-t border-ink/10">
        <div className="mx-auto flex w-full max-w-[1400px] flex-col items-start justify-between gap-5 px-5 py-8 sm:flex-row sm:items-center sm:px-8 lg:px-12">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="text-[11px] text-ink/40">MIT licensed · built in the open</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-semibold text-ink/50">
            <a href="#how-it-works" className="transition-colors hover:text-ink">
              How it works
            </a>
            <a href="#presets" className="transition-colors hover:text-ink">
              Presets
            </a>
            <a href="https://unsplash.com" target="_blank" rel="noreferrer" className="transition-colors hover:text-ink">
              Sample photos: Unsplash
            </a>
            {REPO_URL && (
              <a href={REPO_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 transition-colors hover:text-ink">
                <Code2 className="size-3.5" />
                Source
              </a>
            )}
          </div>
        </div>
      </footer>

      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-ink/75 text-paper backdrop-blur-sm">
          <div className="rounded-[2rem] border border-dashed border-paper/40 px-10 py-12 text-center">
            <p className="font-display text-4xl italic">Drop it. It stays local.</p>
            <p className="mt-2 text-xs text-paper/60">JPG · PNG · WebP · HEIC</p>
          </div>
        </div>
      )}

      {loading && <LoadingVeil />}
    </div>
  )
}

function HeroCollage({ onSample, pendingSample }: { onSample: (sample: SamplePhoto) => void; pendingSample: string | null }) {
  const [coast, food, portrait] = SAMPLE_PHOTOS

  return (
    <div className="relative mx-auto h-[420px] w-full max-w-[620px] sm:h-[520px] lg:h-[580px]" aria-label="Sample photos edited with Softlight presets">
      <div className="pointer-events-none absolute inset-x-[10%] top-[12%] bottom-[10%] rounded-[3rem] bg-[radial-gradient(closest-side,rgba(239,91,42,0.16),transparent)] blur-2xl" aria-hidden="true" />

      <button
        type="button"
        onClick={() => onSample(coast)}
        disabled={pendingSample !== null}
        aria-label="Open the coast sample"
        className="float-soft group absolute top-[7%] left-[2%] w-[57%] -rotate-3 text-left"
        style={{ '--tilt': '-3deg', animationDelay: '0.1s' } as CSSProperties}
      >
        <span className="block rounded-[1.15rem] border border-ink/10 bg-paper-raised p-2 shadow-[0_30px_60px_-28px_rgba(22,21,18,0.55)] transition-shadow duration-300 group-hover:shadow-[0_36px_70px_-24px_rgba(22,21,18,0.55)]">
          <img
            src={coast.src}
            alt={coast.alt}
            className="aspect-[3/4] w-full rounded-[0.8rem] object-cover"
            style={{ filter: 'saturate(1.06) contrast(1.02) sepia(0.06)' }}
          />
          <span className="flex items-center justify-between gap-2 px-1 pt-2.5 pb-1">
            <span className="text-[10px] font-bold tracking-[0.16em] text-ink/45 uppercase">Coastline</span>
            <span className="rounded-full bg-sage/15 px-2 py-0.5 text-[10px] font-semibold text-sage">Travel & Vivid</span>
          </span>
        </span>
        {pendingSample === coast.id && <span className="absolute inset-0 rounded-[1.15rem] bg-ink/35" />}
      </button>

      <button
        type="button"
        onClick={() => onSample(food)}
        disabled={pendingSample !== null}
        aria-label="Open the brunch sample"
        className="drift-slow group absolute top-[2%] right-[0%] w-[43%] rotate-3 text-left"
        style={{ animationDelay: '0.6s' } as CSSProperties}
      >
        <span className="block rounded-[1.15rem] border border-ink/10 bg-paper-raised p-2 shadow-[0_26px_50px_-26px_rgba(22,21,18,0.5)]">
          <img
            src={food.src}
            alt={food.alt}
            className="aspect-square w-full rounded-[0.8rem] object-cover"
            style={{ filter: 'saturate(1.16) contrast(1.04) sepia(0.05)' }}
          />
          <span className="flex items-center justify-between gap-2 px-1 pt-2.5 pb-1">
            <span className="text-[10px] font-bold tracking-[0.16em] text-ink/45 uppercase">Brunch</span>
            <span className="rounded-full bg-tangerine/10 px-2 py-0.5 text-[10px] font-semibold text-tangerine-deep">Food & Table</span>
          </span>
        </span>
      </button>

      <button
        type="button"
        onClick={() => onSample(portrait)}
        disabled={pendingSample !== null}
        aria-label="Open the portrait sample"
        className="float-soft group absolute right-[8%] bottom-[1%] w-[46%] rotate-[1.5deg] text-left"
        style={{ '--tilt': '1.5deg', animationDelay: '1.1s' } as CSSProperties}
      >
        <span className="block rounded-[1.15rem] border border-ink/10 bg-paper-raised p-2 shadow-[0_30px_60px_-26px_rgba(22,21,18,0.55)]">
          <img
            src={portrait.src}
            alt={portrait.alt}
            className="aspect-[4/5] w-full rounded-[0.8rem] object-cover"
            style={{ filter: 'saturate(0.96) contrast(0.98) sepia(0.1) brightness(1.03)' }}
          />
          <span className="flex items-center justify-between gap-2 px-1 pt-2.5 pb-1">
            <span className="text-[10px] font-bold tracking-[0.16em] text-ink/45 uppercase">Soft Skin</span>
            <span className="rounded-full bg-ink/5 px-2 py-0.5 text-[10px] font-semibold text-ink/55">Portrait & Skin</span>
          </span>
        </span>
      </button>

      <div className="pointer-events-none absolute bottom-[12%] left-[1%] grid size-[96px] -rotate-6 place-items-center rounded-full bg-tangerine text-center text-paper shadow-[0_18px_40px_-18px_rgba(239,91,42,0.8)] sm:size-[112px]" aria-hidden="true">
        <span className="leading-none">
          <span className="block font-display text-[30px] font-semibold sm:text-[36px]">120</span>
          <span className="mt-1 block text-[9px] font-bold tracking-[0.18em] uppercase">original looks</span>
        </span>
      </div>
    </div>
  )
}

function HowStep({ number, title, copy }: { number: string; title: string; copy: string }) {
  return (
    <li className="group relative">
      <span className="font-mono text-[11px] font-semibold text-tangerine">{number}</span>
      <h3 className="mt-2 font-display text-[28px] leading-none tracking-[-0.02em] text-ink transition-transform duration-200 ease-[var(--ease-out)] group-hover:translate-x-1">
        {title}
      </h3>
      <p className="mt-2.5 max-w-[32ch] text-[13px] leading-relaxed text-ink/55">{copy}</p>
    </li>
  )
}

function PrivacyCard({ icon, title, copy }: { icon: ReactNode; title: string; copy: string }) {
  return (
    <div className="rounded-2xl border border-cream/10 bg-cream/[0.045] p-4 sm:p-5">
      <span className="grid size-8 place-items-center rounded-full bg-tangerine/15 text-tangerine">{icon}</span>
      <h3 className="mt-3 font-display text-[23px] leading-tight tracking-[-0.02em] text-cream">{title}</h3>
      <p className="mt-1.5 text-[12px] leading-relaxed text-cream/50">{copy}</p>
    </div>
  )
}

function LoadingVeil() {
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-paper/75 backdrop-blur-sm">
      <div className="flex items-center gap-3 rounded-full border border-ink/10 bg-paper-raised px-5 py-3 text-xs font-bold text-ink shadow-xl">
        <Loader2 className="size-4 animate-spin text-tangerine" />
        Opening your photo…
      </div>
    </div>
  )
}
