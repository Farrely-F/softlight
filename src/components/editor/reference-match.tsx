import { useMemo, useState } from 'react'
import { Loader2, Pipette, X } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '../../lib/cn'
import { createAiPreviewDataUrl } from '../../lib/image'
import { matchReferenceLocally } from '../../lib/match-actions'
import { useEditorStore } from '../../store/editor-store'
import { useAgentChat, useChatStore } from './use-agent-chat'
import { useReferencePicker } from './use-reference-picker'

export function ReferenceThumb({ className }: { className?: string }) {
  const reference = useEditorStore((state) => state.reference)
  const src = useMemo(() => (reference ? createAiPreviewDataUrl(reference, 160) : ''), [reference])
  if (!reference) return null
  return <img src={src} alt="Reference look" className={cn('shrink-0 rounded-[8px] object-cover', className)} />
}

/** Small "reference attached" pill used by the prompt bar and chat. */
export function ReferenceChip() {
  const reference = useEditorStore((state) => state.reference)
  const clearReference = useEditorStore((state) => state.clearReference)
  if (!reference) return null
  return (
    <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/10 bg-[#171717] py-1 pr-1 pl-1 text-[12px] text-cream/75">
      <ReferenceThumb className="size-6 rounded-full" />
      <span className="truncate">Matching “{reference.name}”</span>
      <button
        type="button"
        onClick={clearReference}
        aria-label="Remove reference photo"
        className="pressable grid size-6 shrink-0 place-items-center rounded-full text-cream/50 hover:bg-white/10 hover:text-cream"
      >
        <X className="size-3.5" />
      </button>
    </span>
  )
}

/** Guided-panel card: pick a photo with a look you love, then copy that look onto yours. */
export function ReferenceMatchCard() {
  const image = useEditorStore((state) => state.image)
  const reference = useEditorStore((state) => state.reference)
  const clearReference = useEditorStore((state) => state.clearReference)
  const { open, input, loading } = useReferencePicker()
  const { usable, busy, send } = useAgentChat()
  const lastAssistant = useChatStore((state) => [...state.items].reverse().find((item) => item.kind === 'assistant' || item.kind === 'error'))
  const [localBusy, setLocalBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)

  const matchLocal = async () => {
    if (!image || !reference || localBusy) return
    setLocalBusy(true)
    setNote(null)
    try {
      const match = await matchReferenceLocally(image, reference)
      setNote(`Applied ${match.result.preset ? `“${match.result.preset.name}”` : 'sliders'} · looks ${Math.round(match.result.closer * 100)}% closer. Undo any step in History.`)
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Could not match that photo.')
    } finally {
      setLocalBusy(false)
    }
  }

  const matchAi = async () => {
    setNote(null)
    await send('Match the look of my reference photo.')
  }

  const working = localBusy || busy

  return (
    <section className="rounded-[12px] border border-white/10 bg-[#141414] p-3">
      {input}
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-[7px] border border-[#fbbf24]/25 bg-[#fbbf24]/10 text-[#fbbf24]">
          <Pipette className="size-3" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[13px] font-medium text-cream">Copy a look from another photo</h3>
          <p className="mt-1 text-[12px] leading-relaxed text-cream/45">
            Save a photo whose colors you love (from Unsplash, Pinterest, anywhere), add it here, and we&apos;ll recreate its grade on yours.
          </p>
        </div>
      </div>

      {!reference ? (
        <button
          type="button"
          onClick={open}
          disabled={!image || loading}
          className="pressable mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-[10px] border border-dashed border-white/20 bg-[#101010] text-[13px] font-medium text-cream/75 hover:border-white/35 hover:text-cream disabled:opacity-50"
        >
          {loading ? <Loader2 className="size-4 animate-spin" /> : <Pipette className="size-4" />}
          {loading ? 'Opening…' : 'Add a reference photo'}
        </button>
      ) : (
        <div className="mt-3 space-y-2.5">
          <div className="flex items-center gap-3">
            <ReferenceThumb className="size-14" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-cream">{reference.name}</p>
              <div className="mt-1 flex gap-3 text-[12px]">
                <button type="button" onClick={open} className="font-medium text-cream/60 underline decoration-white/20 underline-offset-4 hover:text-cream">
                  Replace
                </button>
                <button type="button" onClick={clearReference} className="font-medium text-cream/60 underline decoration-white/20 underline-offset-4 hover:text-cream">
                  Remove
                </button>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={matchLocal}
              disabled={working || !image}
              className="pressable inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[10px] bg-cream px-2 text-[13px] font-semibold text-studio hover:bg-white disabled:opacity-50"
            >
              {localBusy ? <Loader2 className="size-4 animate-spin" /> : null}
              Match instantly
            </button>
            <button
              type="button"
              onClick={matchAi}
              disabled={working || !image || !usable}
              title={usable ? undefined : 'Set up AI in the AI tab to enable this'}
              className="pressable inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[10px] border border-white/15 bg-[#1e1e1e] px-2 text-[13px] font-medium text-cream hover:border-white/30 disabled:opacity-40"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              Match with AI
            </button>
          </div>
          {!usable && <p className="text-[12px] leading-relaxed text-cream/40">Instant matching works offline. AI adds a second pass for grain, mood and split tones.</p>}
          {note && <p className="rounded-[10px] border border-[#4ade80]/20 bg-[#4ade80]/[.06] px-2.5 py-2 text-[12px] leading-relaxed text-[#bbf7d0]">{note}</p>}
          {!note && lastAssistant && !working && (
            <p className={cn('rounded-[10px] border px-2.5 py-2 text-[12px] leading-relaxed', lastAssistant.kind === 'error' ? 'border-[#f87171]/25 bg-[#f87171]/[.07] text-[#fca5a5]' : 'border-white/10 bg-[#1a1a1a] text-cream/70')}>
              {lastAssistant.text}
            </p>
          )}
        </div>
      )}
    </section>
  )
}
