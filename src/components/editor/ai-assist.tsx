import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, ExternalLink, Loader2, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { suggest, type AiSuggestion } from '../../lib/ai'
import type { LoadedImage } from '../../types'
import { createAiPreviewDataUrl } from '../../lib/image'
import { PHOTO_TYPES, VIBES } from '../../lib/recommendations'
import { useEditorStore } from '../../store/editor-store'

const AI_TIMEOUT_MS = 8000

export function AiAssist() {
  const image = useEditorStore((state) => state.image)
  const config = useEditorStore((state) => state.aiConfig)
  const setAiConfig = useEditorStore((state) => state.setAiConfig)
  const setPhotoType = useEditorStore((state) => state.setPhotoType)
  const setVibe = useEditorStore((state) => state.setVibe)

  const [setupOpen, setSetupOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<{ image: LoadedImage; suggestion: AiSuggestion } | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const configured = config.geminiKey.trim().length > 0

  useEffect(() => {
    abortRef.current?.abort()
  }, [image])

  useEffect(() => () => abortRef.current?.abort(), [])

  const runAi = async () => {
    if (!image) return
    if (!configured) {
      setSetupOpen(true)
      return
    }

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    const timeout = window.setTimeout(() => controller.abort(), AI_TIMEOUT_MS)
    setLoading(true)

    try {
      const suggestion = await suggest(createAiPreviewDataUrl(image), config, controller.signal)
      setResult({ image, suggestion })
      // AI only picks a photo type + vibe. Local recommendations still do the ranking.
      setPhotoType(suggestion.photoType)
      setVibe(suggestion.vibe)
    } catch (cause) {
      const aborted = cause instanceof DOMException && cause.name === 'AbortError'
      toast.error(
        aborted
          ? 'AI took too long to answer. Your local picks are still here.'
          : cause instanceof Error
            ? cause.message
            : 'AI assist could not finish. Your local picks are still here.',
      )
    } finally {
      window.clearTimeout(timeout)
      setLoading(false)
    }
  }

  const activeResult = result && result.image === image ? result.suggestion : null
  const typeLabel = PHOTO_TYPES.find((item) => item.id === activeResult?.photoType)?.label
  const vibeLabel = VIBES.find((item) => item.id === activeResult?.vibe)?.label

  return (
    <section className="rounded-[12px] border border-white/10 bg-[#141414] p-3">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-[7px] border border-[#f472d0]/20 bg-[#f472d0]/10 text-[#f472d0]">
          <Sparkles className="size-3" />
        </span>
        <div>
          <h3 className="flex items-center gap-1.5 text-[11px] font-medium text-cream">
            AI vibe read
            <span className="rounded-[5px] border border-white/10 px-1.5 py-0.5 font-mono text-[8px] tracking-[0.04em] text-cream/35 uppercase">
              Optional
            </span>
          </h3>
          <p className="mt-1 text-[10px] leading-relaxed text-cream/40">
            A free Gemini key can read the photo and set the two choices above. The local picks never wait for it.
          </p>
        </div>
      </div>

      {activeResult && (
        <div className="mt-3 flex items-start gap-2 rounded-[10px] border border-[#4ade80]/20 bg-[#4ade80]/[.06] p-2.5">
          <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-[#4ade80]" />
          <div>
            <p className="text-[10px] font-medium text-cream/85">
              Read as {typeLabel} · {vibeLabel}
            </p>
            {activeResult.note && <p className="mt-1 text-[10px] leading-relaxed text-cream/50">“{activeResult.note}”</p>}
            <p className="mt-1 text-[10px] text-cream/35">The three picks above just re-ranked for you.</p>
          </div>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={runAi}
          disabled={loading || !image}
          className="pressable inline-flex items-center gap-1.5 rounded-[8px] bg-cream px-2.5 py-1.5 text-[10px] font-medium text-studio hover:bg-white disabled:opacity-50"
        >
          {loading ? <Loader2 className="size-3 animate-spin" /> : <Sparkles className="size-3" />}
          {loading ? 'Reading the light…' : configured ? 'Ask AI to read the photo' : 'Set up optional AI'}
        </button>
        {configured && (
          <button
            type="button"
            onClick={() => setSetupOpen((open) => !open)}
            aria-expanded={setupOpen}
            className="text-[10px] font-medium text-cream/40 transition-colors hover:text-cream/80"
          >
            {setupOpen ? 'Hide setup' : 'AI settings'}
          </button>
        )}
      </div>

      {setupOpen && (
        <div className="mt-3 space-y-2.5 rounded-[10px] border border-white/10 bg-[#0f0f0f] p-3">
          <label className="block">
            <span className="mb-1.5 block font-mono text-[8px] tracking-[0.06em] text-cream/35 uppercase">Gemini API key</span>
            <input
              type="password"
              value={config.geminiKey}
              onChange={(event) => setAiConfig({ geminiKey: event.target.value })}
              placeholder="AIza…"
              autoComplete="off"
              spellCheck={false}
              className="h-8 w-full rounded-[8px] border border-white/10 bg-[#141414] px-2.5 text-[10px] text-cream placeholder:text-cream/25 focus:border-white/25 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block font-mono text-[8px] tracking-[0.06em] text-cream/35 uppercase">Model</span>
            <input
              type="text"
              value={config.geminiModel}
              onChange={(event) => setAiConfig({ geminiModel: event.target.value })}
              spellCheck={false}
              className="h-8 w-full rounded-[8px] border border-white/10 bg-[#141414] px-2.5 text-[10px] text-cream focus:border-white/25 focus:outline-none"
            />
          </label>
          <div className="flex items-center justify-between gap-2">
            <a
              href="https://aistudio.google.com/app/apikey"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[10px] font-medium text-cream/70 underline decoration-white/20 underline-offset-4 hover:text-cream"
            >
              Get a free Gemini API key <ExternalLink className="size-3" />
            </a>
            <button
              type="button"
              onClick={() => setSetupOpen(false)}
              className="pressable rounded-[8px] border border-white/10 px-2.5 py-1.5 text-[10px] font-medium text-cream/70 hover:border-white/20 hover:text-cream"
            >
              Done
            </button>
          </div>
          <p className="text-[10px] leading-relaxed text-cream/35">
            Stored only in this browser. For a public deployment, proxy requests through your own server so the key is not exposed.
          </p>
        </div>
      )}
    </section>
  )
}
