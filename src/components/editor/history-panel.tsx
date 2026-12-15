import { useEffect, useState } from 'react'
import { History, RotateCcw } from 'lucide-react'
import { cn } from '../../lib/cn'
import { getPreset } from '../../presets'
import { useEditorStore } from '../../store/editor-store'
import type { HistoryEntry } from '../../lib/history'

function clock(at: number): string {
  return new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function ago(at: number, now: number): string {
  const seconds = Math.max(0, Math.round((now - at) / 1000))
  if (seconds < 10) return 'just now'
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  return `${Math.round(minutes / 60)}h ago`
}

function summarize(entry: HistoryEntry): string {
  const { snapshot } = entry
  const preset = getPreset(snapshot.presetId)
  const parts = [preset ? `${preset.name} ${Math.round(snapshot.strength * 100)}%` : 'No preset']
  if (snapshot.crop.aspect !== 'original') parts.push(snapshot.crop.aspect)
  const tweaks = Object.values(snapshot.manual).filter((value) => Math.abs(value) > 0.001).length
  if (tweaks) parts.push(`${tweaks} tweak${tweaks === 1 ? '' : 's'}`)
  return parts.join(' · ')
}

/** Timestamped edit timeline. Tap any point to go back to exactly that state. */
export function HistoryPanel({ onRestored }: { onRestored?: () => void }) {
  const history = useEditorStore((state) => state.history)
  const currentId = useEditorStore((state) => state.historyCurrentId)
  const restore = useEditorStore((state) => state.restoreHistory)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000)
    return () => window.clearInterval(timer)
  }, [])

  const entries = [...history].reverse()

  return (
    <section className="flex h-full min-h-0 flex-col overflow-hidden rounded-[16px] border border-white/10 bg-[#1e1e1e]">
      <div className="flex items-center justify-between gap-3 px-3.5 pt-3.5 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-[#fbbf24]" aria-hidden="true" />
          <h2 className="text-[13px] leading-none font-medium text-cream">History</h2>
        </div>
        <span className="font-mono text-[10px] tracking-[0.03em] text-cream/35">{history.length} steps</span>
      </div>
      <ol className="thin-scrollbar min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain px-2.5 pb-3">
        {entries.map((entry) => {
          const current = entry.id === currentId
          return (
            <li key={entry.id}>
              <button
                type="button"
                disabled={current}
                onClick={() => {
                  restore(entry.id)
                  onRestored?.()
                }}
                aria-current={current ? 'step' : undefined}
                className={cn(
                  'group flex w-full items-start gap-2.5 rounded-[12px] border px-3 py-2.5 text-left transition-colors',
                  current ? 'border-[#4ade80]/30 bg-[#4ade80]/[.06]' : 'border-white/10 bg-[#171717] hover:border-white/25 active:bg-[#202020]',
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-cream">{entry.label}</span>
                  <span className="mt-0.5 block truncate text-[12px] text-cream/45">{summarize(entry)}</span>
                </span>
                <span className="shrink-0 text-right">
                  <time dateTime={new Date(entry.at).toISOString()} className="block font-mono text-[11px] text-cream/60">
                    {clock(entry.at)}
                  </time>
                  <span className="mt-0.5 flex items-center justify-end gap-1 text-[11px] text-cream/35">
                    {current ? (
                      <span className="font-medium text-[#86efac]">Current</span>
                    ) : (
                      <>
                        <RotateCcw className="size-3 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
                        {ago(entry.at, now)}
                      </>
                    )}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

/** Desktop header control: opens the timeline in a popover. */
export function HistoryPopover() {
  const [open, setOpen] = useState(false)
  const count = useEditorStore((state) => state.history.length)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label="Edit history"
        title="Edit history"
        className={cn(
          'pressable relative grid size-8 place-items-center rounded-[8px] border border-white/10 bg-[#1e1e1e] text-cream/55 hover:border-white/20 hover:text-cream',
          open && 'border-white/25 text-cream',
        )}
      >
        <History className="size-3.5" />
        {count > 1 && <span className="absolute -top-1 -right-1 grid min-w-4 place-items-center rounded-full bg-[#fbbf24] px-1 text-[9px] leading-4 font-semibold text-black">{count - 1}</span>}
      </button>
      {open && (
        <>
          <button type="button" aria-label="Close history" tabIndex={-1} onClick={() => setOpen(false)} className="fixed inset-0 z-30 cursor-default" />
          <div className="absolute top-full right-0 z-40 mt-2 h-[min(70vh,560px)] w-[360px] shadow-2xl">
            <HistoryPanel />
          </div>
        </>
      )}
    </div>
  )
}
