import { useState, type ReactNode } from 'react'
import { Compass, Grid2X2 } from 'lucide-react'
import { cn } from '../../lib/cn'
import { GuidedPanel } from './guided-panel'
import { PresetLibrary } from './preset-library'

type PanelTab = 'guided' | 'library'

export function PresetPanel() {
  const [tab, setTab] = useState<PanelTab>('guided')

  return (
    <aside className="flex h-full min-h-0 w-full flex-col border-studio-line/70 bg-studio lg:w-[368px] lg:shrink-0 lg:border-r">
      <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-3 sm:px-5">
        <div>
          <p className="font-display text-[22px] leading-none text-cream">Presets</p>
          <p className="mt-1.5 text-[10px] font-semibold tracking-[0.16em] text-cream/35 uppercase">120 looks · 10 families</p>
        </div>
      </div>

      <div className="mx-4 mb-3 grid grid-cols-2 gap-1 rounded-xl border border-studio-line/80 bg-studio-raised/70 p-1 sm:mx-5">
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
        'flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors duration-200 ease-[var(--ease-out)]',
        active ? 'bg-cream text-studio' : 'text-cream/50 hover:text-cream/85',
      )}
    >
      {icon}
      {children}
    </button>
  )
}
