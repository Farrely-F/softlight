import { useEffect, useRef, useState, type ReactNode } from 'react'
import { animate, motion, useDragControls, useMotionValue, useMotionValueEvent, type PanInfo } from 'motion/react'
import { History, SlidersHorizontal, SwatchBook } from 'lucide-react'
import { cn } from '../../lib/cn'
import { LensIcon } from '../ui/lens-icon'
import type { AgentUi } from '../../lib/ai-agent'
import { AdjustPanel } from './adjust-panel'
import { AiChatPanel } from './ai-chat-drawer'
import { HistoryPanel } from './history-panel'
import { PresetPanel } from './preset-panel'

export type SheetTab = 'presets' | 'adjust' | 'ai' | 'history'

import { DOCK_HEIGHT, SHEET_SNAPS } from './sheet-constants'
const SHEET_CHROME_PX = 104 // handle + tab row + margins above the scrolling body

const TABS: { id: SheetTab; label: string; icon: ReactNode }[] = [
  { id: 'presets', label: 'Presets', icon: <SwatchBook className="size-4" /> },
  { id: 'adjust', label: 'Adjust', icon: <SlidersHorizontal className="size-4" /> },
  { id: 'ai', label: 'AI', icon: <LensIcon className="size-4" /> },
  { id: 'history', label: 'History', icon: <History className="size-4" /> },
]

/** Bottom dock that reopens the sheet; hidden behind the sheet while it is open. */
export function MobileDock({ onOpen }: { onOpen: (tab: SheetTab) => void }) {
  return (
    <nav
      aria-label="Editor tools"
      style={{ height: `calc(${DOCK_HEIGHT} + env(safe-area-inset-bottom, 0px))` }}
      className="grid shrink-0 grid-cols-4 gap-1 border-t border-white/10 bg-[#0d0c0c] px-3 pt-2 pb-[env(safe-area-inset-bottom,0px)]"
    >
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => onOpen(tab.id)}
          className="pressable flex flex-col items-center justify-center gap-1 rounded-[12px] text-[11px] font-medium text-cream/60 active:bg-white/5"
        >
          {tab.icon}
          {tab.label}
        </button>
      ))}
    </nav>
  )
}

export function MobileSheet({
  open,
  onOpenChange,
  tab,
  onTab,
  snap,
  onSnap,
  ui,
  onTop,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  tab: SheetTab
  onTab: (tab: SheetTab) => void
  snap: number | string | null
  onSnap: (snap: number | string | null) => void
  ui: AgentUi
  onTop?: (top: number | null) => void
}) {
  // Not a modal dialog on purpose: the photo, prompt bar and dock stay focusable and readable
  // by assistive tech while the sheet is up, so there is no focus trap or aria-hidden here.
  const [vh, setVh] = useState(() => window.innerHeight)
  useEffect(() => {
    const update = () => setVh(window.visualViewport?.height ?? window.innerHeight)
    update()
    window.visualViewport?.addEventListener('resize', update)
    window.addEventListener('resize', update)
    return () => {
      window.visualViewport?.removeEventListener('resize', update)
      window.removeEventListener('resize', update)
    }
  }, [])

  const height = Math.round(vh * SHEET_SNAPS[1])
  const lowY = height - Math.round(vh * SHEET_SNAPS[0])
  const closedY = height
  const targetY = !open ? closedY : snap === SHEET_SNAPS[1] ? 0 : lowY

  const y = useMotionValue(closedY)
  const controls = useDragControls()
  const first = useRef(true)

  useEffect(() => {
    const controller = animate(y, targetY, first.current ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 42, mass: 0.9 })
    first.current = false
    return () => controller.stop()
  }, [targetY, y])

  useMotionValueEvent(y, 'change', (latest) => onTop?.(open ? Math.round(vh - height + latest) : null))
  useEffect(() => {
    if (!open) onTop?.(null)
  }, [open, onTop])

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    // Project where the flick would land, then pick the nearest resting place.
    const projected = y.get() + info.velocity.y * 0.18
    const stops: [number, 'high' | 'low' | 'closed'][] = [
      [0, 'high'],
      [lowY, 'low'],
      [closedY, 'closed'],
    ]
    const [, nearest] = stops.reduce((best, stop) => (Math.abs(stop[0] - projected) < Math.abs(best[0] - projected) ? stop : best))
    if (nearest === 'closed') onOpenChange(false)
    else {
      onSnap(nearest === 'high' ? SHEET_SNAPS[1] : SHEET_SNAPS[0])
      onOpenChange(true)
      // If the snap did not change, targetY is unchanged and the effect will not run: spring back by hand.
      animate(y, nearest === 'high' ? 0 : lowY, { type: 'spring', stiffness: 420, damping: 42, mass: 0.9 })
    }
  }

  const visible = vh - (vh - height + (open ? targetY : closedY))
  const bodyHeight = `max(8rem, ${Math.round(visible - SHEET_CHROME_PX)}px - env(safe-area-inset-bottom, 0px))`

  return (
    <motion.section
      role="region"
      aria-label="Editing tools"
      aria-hidden={!open}
      inert={!open}
      style={{ y, height }}
      drag="y"
      dragControls={controls}
      dragListener={false}
      dragConstraints={{ top: 0, bottom: closedY }}
      dragElastic={{ top: 0.06, bottom: 0.1 }}
      dragMomentum={false}
      onDragEnd={handleDragEnd}
      className="fixed inset-x-0 bottom-0 z-40 flex flex-col rounded-t-[22px] border border-b-0 border-white/10 bg-[#111] text-cream shadow-[0_-24px_60px_-20px_rgba(0,0,0,.8)]"
    >
      <div
        onPointerDown={(event) => controls.start(event)}
        className="mx-auto flex h-8 w-full shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing"
        aria-hidden="true"
      >
        <span className="h-1.5 w-10 rounded-full bg-white/25" />
      </div>

      <div className="mx-3 mb-2 grid shrink-0 grid-cols-4 gap-1 rounded-[12px] border border-white/10 bg-[#141414] p-1" role="tablist">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => {
              onTab(item.id)
              // Chat needs room for the keyboard and history.
              if (item.id === 'ai') onSnap(SHEET_SNAPS[1])
            }}
            className={cn(
              'flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-[9px] px-1 text-[11px] font-medium transition-colors',
              tab === item.id ? 'border border-white/10 bg-[#2a2a2a] text-cream' : 'text-cream/45',
            )}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </div>

      <div style={{ height: bodyHeight }} className="min-h-0 shrink-0 overflow-hidden px-2 pb-[env(safe-area-inset-bottom,0px)]">
        {tab === 'presets' && <PresetPanel />}
        {tab === 'adjust' && <AdjustPanel />}
        {tab === 'ai' && <AiChatPanel ui={ui} embedded />}
        {tab === 'history' && <HistoryPanel />}
      </div>
    </motion.section>
  )
}
