import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, Download, ImagePlus, Loader2, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '../lib/cn'
import { useEditorStore } from '../store/editor-store'
import { Logo } from '../components/ui/logo'
import { FileDropZone } from '../components/ui/file-drop-zone'
import { PresetPanel } from '../components/editor/preset-panel'
import { CanvasStage } from '../components/editor/canvas-stage'
import { AdjustPanel } from '../components/editor/adjust-panel'
import { ExportSheet } from '../components/editor/export-sheet'

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window === 'undefined' ? true : window.matchMedia('(min-width: 1024px)').matches,
  )

  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)')
    const handleChange = (event: MediaQueryListEvent) => setIsDesktop(event.matches)
    query.addEventListener('change', handleChange)
    return () => query.removeEventListener('change', handleChange)
  }, [])

  return isDesktop
}

export function EditorPage() {
  const isDesktop = useIsDesktop()
  const inputRef = useRef<HTMLInputElement>(null)

  const image = useEditorStore((state) => state.image)
  const loading = useEditorStore((state) => state.loading)
  const loadFile = useEditorStore((state) => state.loadFile)
  const setView = useEditorStore((state) => state.setView)
  const setShowOriginal = useEditorStore((state) => state.setShowOriginal)
  const resetAll = useEditorStore((state) => state.resetAll)

  const [cropOpen, setCropOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [mobileTab, setMobileTab] = useState<'presets' | 'adjust'>('presets')

  const closeExport = useCallback(() => setExportOpen(false), [])

  const handleFile = async (file: File) => {
    const ok = await loadFile(file)
    if (!ok) toast.error(useEditorStore.getState().error ?? 'That photo could not be opened.')
  }

  const handleReplace = async (file: File) => {
    const ok = await loadFile(file)
    if (!ok) toast.error(useEditorStore.getState().error ?? 'That photo could not be opened.')
  }

  useEffect(() => {
    if (!image) return
    const isTyping = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false
      return (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable
      )
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (isTyping(event.target)) return
      if (event.key === '\\' && !exportOpen) {
        event.preventDefault()
        setShowOriginal(true)
      }
      if (event.key === 'Escape' && cropOpen && !exportOpen) {
        setCropOpen(false)
      }
    }
    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.key === '\\') setShowOriginal(false)
    }
    const handleBlur = () => setShowOriginal(false)

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', handleBlur)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', handleBlur)
      setShowOriginal(false)
    }
  }, [image, cropOpen, exportOpen, setShowOriginal])

  const backHome = () => {
    setCropOpen(false)
    setExportOpen(false)
    setView('home')
  }

  return (
    <div className="flex h-dvh min-h-[520px] flex-col overflow-hidden bg-[#090808] text-cream">
      <header className="relative z-20 grid h-16 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3 bg-[#090808] px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={backHome}
            aria-label="Back to home"
            className="pressable grid size-8 shrink-0 place-items-center rounded-[8px] border border-white/10 bg-[#1e1e1e] text-cream/55 hover:border-white/20 hover:text-cream"
          >
            <ArrowLeft className="size-3.5" />
          </button>
          <Logo tone="light" markOnly className="hidden sm:inline-flex" />
          <span className="hidden items-center gap-1.5 rounded-[8px] border border-white/10 bg-[#1e1e1e] px-2.5 py-1.5 text-[11px] font-medium text-cream md:inline-flex">
            <span className="size-1.5 rounded-full bg-[#4ade80]" aria-hidden="true" />
            Workflow
          </span>
        </div>

        <div className="flex min-w-0 flex-col items-center gap-1">
          {image ? (
            <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-cream/55">
              <span className="font-mono text-[12px] leading-none text-cream/30">‹</span>
              <span className="inline-flex min-w-0 items-center gap-2 rounded-[8px] border border-white/10 bg-[#1e1e1e] px-2.5 py-1.5 text-cream">
                <span className="size-3 shrink-0 rounded-[3px] border border-white/10 bg-[#141414]" aria-hidden="true" />
                <span className="max-w-[150px] truncate font-medium sm:max-w-[240px]">{image.name}</span>
              </span>
              <span className="font-mono text-[12px] leading-none text-cream/30">›</span>
            </div>
          ) : (
            <p className="text-[12px] font-medium text-cream/70">Open a photo</p>
          )}
          <p className="font-mono text-[9px] tracking-[0.02em] text-cream/25">photo preset workflow v.1</p>
        </div>

        <div className="flex items-center justify-end gap-2">
          {image && (
            <>
              <input
                ref={inputRef}
                type="file"
                accept="image/*,.heic,.heif"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file) {
                    void handleReplace(file)
                    event.target.value = ''
                  }
                }}
              />
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={loading}
                aria-label="Change photo"
                title="Change photo"
                className="pressable grid size-8 place-items-center rounded-[8px] border border-white/10 bg-[#1e1e1e] text-cream/55 hover:border-white/20 hover:text-cream disabled:opacity-50"
              >
                {loading ? <Loader2 className="size-3.5 animate-spin" /> : <ImagePlus className="size-3.5" />}
              </button>
              <button
                type="button"
                onClick={resetAll}
                aria-label="Reset adjustments"
                title="Reset adjustments"
                className="pressable hidden size-8 place-items-center rounded-[8px] border border-white/10 bg-[#1e1e1e] text-cream/55 hover:border-white/20 hover:text-cream sm:grid"
              >
                <RotateCcw className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setExportOpen(true)}
                className="pressable inline-flex h-8 items-center gap-1.5 rounded-[9px] bg-cream px-3 text-[11px] font-medium text-studio hover:bg-white"
              >
                <Download className="size-3.5" />
                Export
              </button>
            </>
          )}
        </div>
      </header>

      {!image ? (
        <main className="studio-texture flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto p-5">
          <div className="w-full max-w-xl">
            <div className="mb-6 text-center">
              <p className="text-[34px] leading-none font-medium tracking-[-0.045em] text-cream">
                Bring a photo. <span className="text-cream/35">We&apos;ll bring the light.</span>
              </p>
              <p className="mx-auto mt-3 max-w-[42ch] text-[12px] leading-relaxed text-cream/40">
                Drop a file here or choose one from your device. It opens locally — nothing is uploaded.
              </p>
            </div>
            <FileDropZone onFile={handleFile} loading={loading} />
            <div className="mt-5 text-center">
              <button
                type="button"
                onClick={backHome}
                className="text-[11px] font-medium text-cream/35 transition-colors hover:text-cream/80"
              >
                Back to home
              </button>
            </div>
          </div>
        </main>
      ) : isDesktop ? (
        <div className="studio-texture flex min-h-0 flex-1 gap-3 p-3">
          <PresetPanel />
          <CanvasStage cropOpen={cropOpen} onToggleCrop={() => setCropOpen((open) => !open)} />
          <AdjustPanel />
        </div>
      ) : (
        <div className="studio-texture flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1">
            <CanvasStage cropOpen={cropOpen} onToggleCrop={() => setCropOpen((open) => !open)} />
          </div>
          <div className="flex h-[46svh] max-h-[470px] min-h-[292px] shrink-0 flex-col p-2 pt-0">
            <div className="mb-2 grid grid-cols-2 gap-1 rounded-[10px] border border-white/10 bg-[#141414] p-1">
              <MobileTab active={mobileTab === 'presets'} onClick={() => setMobileTab('presets')}>
                Presets
              </MobileTab>
              <MobileTab active={mobileTab === 'adjust'} onClick={() => setMobileTab('adjust')}>
                Adjust
              </MobileTab>
            </div>
            <div className="min-h-0 flex-1 overflow-hidden">
              {mobileTab === 'presets' ? <PresetPanel /> : <AdjustPanel />}
            </div>
          </div>
        </div>
      )}

      <ExportSheet open={exportOpen} onClose={closeExport} />
    </div>
  )
}

function MobileTab({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'rounded-[8px] px-3 py-1.5 text-[11px] font-medium transition-colors duration-200 ease-[var(--ease-out)]',
        active ? 'border border-white/10 bg-[#2a2a2a] text-cream' : 'text-cream/40 hover:text-cream/80',
      )}
    >
      {children}
    </button>
  )
}
