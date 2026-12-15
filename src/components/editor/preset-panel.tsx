import { useState, type ReactNode } from 'react'
import { Compass, Grid2X2 } from 'lucide-react'
import { cn } from '../../lib/cn'
import { GuidedPanel } from './guided-panel'
import { PresetLibrary } from './preset-library'

type PanelTab = 'guided' | 'library'

export function PresetPanel() {
  const [tab, setTab] = useState<PanelTab>('guided')

  return (
    <aside className="flex h-full min-h-0 w-full flex-col overflow-hidden rounded-[16px] border border-white/10 bg-[#1e1e1e] shadow-[0_24px_60px_-30px_rgba(0,0,0,.85)] lg:w-[336px] lg:shrink-0">
      <div className="flex items-center justify-between gap-3 px-3.5 pt-3.5 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-[#4ade80]" aria-hidden="true" />
          <p className="text-[13px] font-medium leading-none text-cream">Presets</p>
        </div>
        <span className="font-mono text-[10px] tracking-[0.03em] text-cream/30">120 / 10</span>
      </div>

      <div className="mx-3 mb-2 grid grid-cols-2 gap-1 rounded-[10px] border border-white/10 bg-[#141414] p-1">
        <TabButton active={tab === 'guided'} onClick={() => setTab('guided')} icon={<Compass className="size-3.5" />}>
          Guided
        </TabButton>
        <TabButton active={tab === 'library'} onClick={() => setTab('library')} icon={<Grid2X2 className="size-3.5" />}>
          Library
        </TabButton>
      </div>

      {tab === 'guided' ? (
        <div className="thin-scrollbar min-h-0 flex-1 overflow-y-auto">
          <GuidedPanel />
        </div>
      ) : (
        <PresetLibrary />
      )}
    </aside>
  )
}

function TabButton({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean
  onClick: () => void
  icon: ReactNode
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'flex items-center justify-center gap-1.5 rounded-[8px] px-3 py-1.5 text-[11px] font-medium transition-colors duration-200 ease-[var(--ease-out)]',
        active ? 'border border-white/10 bg-[#2a2a2a] text-cream' : 'text-cream/40 hover:text-cream/80',
      )}
    >
      {icon}
      {children}
    </button>
  )
}
