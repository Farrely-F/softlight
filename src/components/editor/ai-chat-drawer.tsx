import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { AlertCircle, Check, Loader2, SendHorizontal, Settings2, Trash2, X } from 'lucide-react'
import type { AgentUi } from '../../lib/ai-agent'
import { cn } from '../../lib/cn'
import { LensIcon } from '../ui/lens-icon'
import { Textarea } from '../ui/input'
import { AiSettings } from './ai-settings'
import { useAgentChat, type ChatItem } from './use-agent-chat'
import { ReferenceChip } from './reference-match'

const SUGGESTIONS = [
  'Make it look warm and golden for Instagram',
  'Give it a moody film look',
  'Crop it 4:5 for a feed post',
  'Brighter and cleaner, but keep it natural',
]

/** Desktop: floating side panel. Phones use <AiChatPanel embedded /> inside the bottom sheet. */
export function AiChatDrawer({ open, onClose, ui }: { open: boolean; onClose: () => void; ui: AgentUi }) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="AI agent chat">
      <button type="button" aria-label="Close AI agent" onClick={onClose} className="absolute inset-0 bg-black/20" tabIndex={-1} />
      <div className="absolute inset-y-3 right-3 w-[400px] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-[16px] border border-white/10 shadow-2xl">
        <AiChatPanel ui={ui} onClose={onClose} />
      </div>
    </div>
  )
}

export function AiChatPanel({ ui, onClose, embedded = false }: { ui: AgentUi; onClose?: () => void; embedded?: boolean }) {
  const { items, busy, usable, clear, send: sendPrompt, hasImage } = useAgentChat(ui)

  const [draft, setDraft] = useState('')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const showSettings = settingsOpen || !usable

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [items, busy, showSettings])

  const send = async (event?: FormEvent) => {
    event?.preventDefault()
    const prompt = draft
    if (!prompt.trim() || busy || !usable || !hasImage) return
    setDraft('')
    await sendPrompt(prompt)
  }

  const coarse = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches

  const settingsButton = (
    <IconButton label="AI settings" active={settingsOpen} onClick={() => setSettingsOpen((value) => !value)}>
      <Settings2 className="size-4" />
    </IconButton>
  )
  const clearButton = (
    <IconButton label="Clear chat" onClick={clear} disabled={!items.length || busy}>
      <Trash2 className="size-4" />
    </IconButton>
  )

  return (
    <section className="flex h-full min-h-0 flex-col overflow-hidden bg-[#111] text-cream">
      {embedded ? (
        <div className="flex shrink-0 items-center justify-between gap-2 px-3 pb-2">
          <p className="text-[12px] text-cream/50">Tell it what you want; it edits the photo.</p>
          <div className="flex gap-1.5">
            {settingsButton}
            {clearButton}
          </div>
        </div>
      ) : (
        <header className="flex shrink-0 items-center gap-2 border-b border-white/10 p-3">
          <span className="grid size-8 place-items-center rounded-[9px] border border-[#f472d0]/25 bg-[#f472d0]/10 text-[#f472d0]">
            <LensIcon className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[14px] font-medium">AI agent</h2>
            <p className="truncate text-[12px] text-cream/45">Tell it what you want; it edits the photo.</p>
          </div>
          {settingsButton}
          {clearButton}
          {onClose && (
            <IconButton label="Close" onClick={onClose}>
              <X className="size-4" />
            </IconButton>
          )}
        </header>
      )}

      <div ref={scrollRef} className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain px-3 py-3 [-webkit-overflow-scrolling:touch]">
        {showSettings && <AiSettings onDone={usable ? () => setSettingsOpen(false) : undefined} />}

        {!items.length && usable && !showSettings && (
          <div className="space-y-2 pt-1">
            <p className="text-[13px] leading-relaxed text-cream/55">
              Try one of these, or describe the look in your own words. I can pick presets, tune sliders, crop, and open export.
            </p>
            <div className="flex flex-col gap-2">
              {SUGGESTIONS.map((text) => (
                <button
                  key={text}
                  type="button"
                  onClick={() => {
                    setDraft(text)
                    inputRef.current?.focus()
                  }}
                  className="pressable min-h-11 rounded-[12px] border border-white/10 bg-[#171717] px-3 py-2 text-left text-[13px] text-cream/80 hover:border-white/20"
                >
                  {text}
                </button>
              ))}
            </div>
          </div>
        )}

        {items.map((item) => (
          <Bubble key={item.id} item={item} />
        ))}
        {busy && (
          <div className="flex items-center gap-2 text-[13px] text-cream/50">
            <Loader2 className="size-3.5 animate-spin" /> Working on it…
          </div>
        )}
      </div>

      <form onSubmit={send} className="shrink-0 border-t border-white/10 bg-[#111] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mb-2 flex empty:hidden">
          <ReferenceChip />
        </div>
        <div className="flex items-end gap-2">
          <Textarea
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !coarse && !event.nativeEvent.isComposing) {
                event.preventDefault()
                void send()
              }
            }}
            rows={1}
            enterKeyHint="send"
            disabled={!usable || !hasImage}
            placeholder={usable ? 'e.g. warmer, softer, crop to 4:5' : 'Set up AI above first'}
            aria-label="Message the AI agent"
            className="max-h-32 flex-1 rounded-[12px] bg-[#1a1a1a]"
          />
          <button
            type="submit"
            disabled={!draft.trim() || busy || !usable || !hasImage}
            aria-label="Send"
            className="pressable grid size-11 shrink-0 place-items-center rounded-[12px] bg-cream text-studio hover:bg-white disabled:opacity-40"
          >
            <SendHorizontal className="size-4" />
          </button>
        </div>
      </form>
    </section>
  )
}

function IconButton({
  label,
  onClick,
  disabled,
  active,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  active?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'pressable grid size-10 shrink-0 place-items-center rounded-[10px] border border-white/10 text-cream/60 hover:border-white/20 hover:text-cream disabled:opacity-35 lg:size-8',
        active && 'bg-[#2a2a2a] text-cream',
      )}
    >
      {children}
    </button>
  )
}

function Bubble({ item }: { item: ChatItem }) {
  if (item.kind === 'tool') {
    return (
      <div className="flex">
        <span
          className={cn(
            'inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px]',
            item.ok ? 'border-[#4ade80]/25 bg-[#4ade80]/[.07] text-[#86efac]' : 'border-[#f87171]/25 bg-[#f87171]/[.07] text-[#fca5a5]',
          )}
        >
          {item.ok ? <Check className="size-3 shrink-0" /> : <AlertCircle className="size-3 shrink-0" />}
          <span className="truncate">{item.text}</span>
        </span>
      </div>
    )
  }
  if (item.kind === 'error') {
    return (
      <p className="flex items-start gap-2 rounded-[12px] border border-[#f87171]/25 bg-[#f87171]/[.07] px-3 py-2 text-[13px] leading-relaxed text-[#fca5a5]">
        <AlertCircle className="mt-0.5 size-3.5 shrink-0" /> {item.text}
      </p>
    )
  }
  const mine = item.kind === 'user'
  return (
    <div className={cn('flex', mine && 'justify-end')}>
      <p
        className={cn(
          'max-w-[88%] rounded-[14px] px-3 py-2 text-[14px] leading-relaxed break-words whitespace-pre-wrap',
          mine ? 'bg-cream text-studio' : 'border border-white/10 bg-[#1a1a1a] text-cream/90',
        )}
      >
        {item.text}
      </p>
    </div>
  )
}
