import { useEffect, useState, type FormEvent } from 'react'
import { AlertCircle, ArrowUp, Check, Loader2, Pipette } from 'lucide-react'
import type { AgentUi } from '../../lib/ai-agent'
import { cn } from '../../lib/cn'
import { Input } from '../ui/input'
import { useAgentChat, type ChatItem } from './use-agent-chat'
import { ReferenceThumb } from './reference-match'
import { useReferencePicker } from './use-reference-picker'
import { useEditorStore } from '../../store/editor-store'

/** The turn since the user's last message: tool chips plus the reply or error. */
function latestTurn(items: ChatItem[]): ChatItem[] {
  const lastUser = items.map((item) => item.kind).lastIndexOf('user')
  return lastUser === -1 ? [] : items.slice(lastUser + 1)
}

/**
 * One-line "describe the look" bar under the canvas. Shares its conversation with the
 * full chat panel; `onSetup` opens that panel when AI is not configured yet.
 */
export function CanvasPromptBar({ ui, onSetup }: { ui: AgentUi; onSetup: () => void }) {
  const { items, busy, usable, send, hasImage } = useAgentChat(ui)
  const [draft, setDraft] = useState('')
  const hasReference = useEditorStore((state) => Boolean(state.reference))
  const picker = useReferencePicker()
  const canSend = usable || hasReference
  const turn = latestTurn(items)
  const lastId = items.at(-1)?.id ?? 0
  const [dismissedId, setDismissedId] = useState(0)
  // The result card floats over the canvas and fades out on its own, so it never reflows the stage.
  useEffect(() => {
    if (busy || !lastId) return
    const timer = window.setTimeout(() => setDismissedId(lastId), 9000)
    return () => window.clearTimeout(timer)
  }, [busy, lastId])
  const showCard = busy || (lastId !== dismissedId && turn.length > 0)
  const reply = [...turn].reverse().find((item) => item.kind === 'assistant' || item.kind === 'error')
  const tools = turn.filter((item) => item.kind === 'tool')

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!canSend) return onSetup()
    const prompt = draft
    if ((!prompt.trim() && !hasReference) || busy || !hasImage) return
    setDraft('')
    await send(prompt)
  }

  return (
    <div className="relative mx-auto mb-2 w-full max-w-[34rem] shrink-0 px-2 sm:px-4">
      {showCard && (
        <div
          aria-live="polite"
          onClick={() => setDismissedId(lastId)}
          className={cn(
            'absolute inset-x-2 bottom-full z-10 mb-1.5 max-h-[38vh] overflow-y-auto rounded-[12px] border px-3 py-2 text-[13px] leading-snug shadow-[0_18px_40px_-20px_rgba(0,0,0,.9)] sm:inset-x-4',
            reply?.kind === 'error' ? 'border-[#f87171]/30 bg-[#2a1515] text-[#fca5a5]' : 'border-white/10 bg-[#171717] text-cream/80',
          )}
        >
          {tools.length > 0 && (
            <div className="mb-1 flex flex-wrap gap-1">
              {tools.map((tool) => (
                <span
                  key={tool.id}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px]',
                    tool.ok ? 'bg-[#4ade80]/10 text-[#86efac]' : 'bg-[#f87171]/10 text-[#fca5a5]',
                  )}
                >
                  {tool.ok ? <Check className="size-3" /> : <AlertCircle className="size-3" />}
                  {tool.text}
                </span>
              ))}
            </div>
          )}
          {busy ? (
            <span className="inline-flex items-center gap-1.5 text-cream/55">
              <Loader2 className="size-3.5 animate-spin" /> Working on it…
            </span>
          ) : (
            reply && <span>{reply.text}</span>
          )}
        </div>
      )}

      {picker.input}
      <form
        onSubmit={submit}
        className="flex items-center gap-2 rounded-[16px] border border-white/10 bg-[#1b1b1b] p-1.5 pl-3 shadow-[0_18px_40px_-20px_rgba(0,0,0,.9)] focus-within:border-white/25"
      >
        <button
          type="button"
          onClick={picker.open}
          disabled={!hasImage || picker.loading}
          aria-label="Match a reference photo's look"
          title="Match a reference photo's look"
          className="pressable grid size-9 shrink-0 place-items-center rounded-[10px] text-cream/60 hover:bg-white/5 hover:text-[#fbbf24] disabled:opacity-40"
        >
          {picker.loading ? <Loader2 className="size-4 animate-spin" /> : <Pipette className="size-4" />}
        </button>
        {hasReference && (
          <button
            type="button"
            onClick={() => useEditorStore.getState().clearReference()}
            aria-label="Remove reference photo"
            title="Remove reference photo"
            className="pressable group relative size-9 shrink-0 overflow-hidden rounded-[10px] border border-[#fbbf24]/40"
          >
            <ReferenceThumb className="size-full rounded-none" />
            <span className="absolute inset-0 grid place-items-center bg-black/55 text-[11px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 group-active:opacity-100">✕</span>
          </button>
        )}
        <Input
          type="text"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onFocus={() => {
            if (!canSend) onSetup()
          }}
          enterKeyHint="send"
          autoComplete="off"
          autoCorrect="off"
          disabled={!hasImage}
          placeholder={hasReference ? 'Optional: what to keep or change' : usable ? 'golden hour portrait — warm, soft skin, a little grain' : 'Set up AI to edit with words'}
          aria-label="Describe the look you want"
          className="h-10 min-w-0 flex-1 border-0 bg-transparent px-0 focus-visible:ring-0 sm:h-10 sm:text-[13px]"
        />
        <button
          type="submit"
          disabled={busy || (canSend && !draft.trim() && !hasReference)}
          aria-label={canSend ? 'Apply' : 'Set up AI'}
          className="pressable inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[12px] bg-[#4ade80] px-3.5 text-[13px] font-semibold text-[#06210f] hover:bg-[#6ee79a] disabled:opacity-40 sm:h-9"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowUp className="size-4" />}
          <span className="hidden min-[400px]:inline">{canSend ? 'Auto-match' : 'Set up'}</span>
        </button>
      </form>
    </div>
  )
}
