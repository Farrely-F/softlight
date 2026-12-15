import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, Download, ImagePlus, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '../lib/cn'
import { formatFileSize } from '../lib/image'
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
    <div className="flex h-dvh min-h-[520px] flex-col overflow-hidden bg-studio text-cream">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-studio-line/80 bg-studio px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={backHome}
            aria-label="Back to home"
            className="pressable grid size-8 shrink-0 place-items-center rounded-full border border-studio-line text-cream/60 hover:border-cream/20 hover:text-cream"
          >
            <ArrowLeft className="size-4" />
          </button>
          <Logo tone="light" markOnly className="hidden sm:inline-flex" />
          {image && (
            <div className="min-w-0 border-l border-studio-line/80 pl-2.5 sm:pl-3">
              <p className="truncate text-[12px] font-semibold text-cream/90">{image.name}</p>
              <p className="truncate text-[10px] text-cream/35">
                {image.width} × {image.height} · {formatFileSize(image.sizeBytes)}
              </p>
            </div>
          )}
          {!image && <p className="text-[12px] font-semibold text-cream/80">Open a photo</p>}
        </div>

        {image && (
          <div className="flex items-center gap-1.5 sm:gap-2">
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
              className="pressable inline-flex items-center gap-1.5 rounded-full border border-studio-line px-2.5 py-2 text-[11px] font-semibold text-cream/60 hover:border-cream/20 hover:text-cream disabled:opacity-50"
            >
              {loading ? <Loader2 className="size-3.5 animate-spin" /> : <ImagePlus className="size-3.5" />}
              <span className="hidden sm:inline">Change photo</span>
            </button>
            <button
              type="button"
              onClick={() => setExportOpen(true)}
              className="pressable inline-flex items-center gap-1.5 rounded-full bg-tangerine px-3.5 py-2 text-[11px] font-bold text-white hover:bg-tangerine-deep"
            >
              <Download className="size-3.5" />
              Export
            </button>
          </div>
        )}
      </header>

      {!image ? (
        <main className="studio-texture flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto p-5">
          <div className="w-full max-w-xl">
            <div className="mb-6 text-center">
              <p className="font-display text-4xl leading-none tracking-[-0.03em] text-cream">
                Bring a photo. <span className="text-tangerine italic">We&apos;ll bring the light.</span>
              </p>
              <p className="mx-auto mt-3 max-w-[42ch] text-xs leading-relaxed text-cream/45">
                Drop a file here or choose one from your device. It opens locally — nothing is uploaded.
              </p>
            </div>
            <FileDropZone onFile={handleFile} loading={loading} />
            <div className="mt-5 text-center">
              <button
                type="button"
                onClick={backHome}
                className="text-[11px] font-semibold text-cream/40 transition-colors hover:text-cream/80"
              >
                Back to home
              </button>
            </div>
          </div>
        </main>
      ) : isDesktop ? (
        <div className="flex min-h-0 flex-1">
          <PresetPanel />
          <CanvasStage cropOpen={cropOpen} onToggleCrop={() => setCropOpen((open) => !open)} />
          <AdjustPanel />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1">
            <CanvasStage cropOpen={cropOpen} onToggleCrop={() => setCropOpen((open) => !open)} />
          </div>
          <div className="flex h-[45svh] max-h-[460px] min-h-[288px] shrink-0 flex-col border-t border-studio-line bg-studio">
            <div className="grid grid-cols-2 gap-1 border-b border-studio-line/80 p-2">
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
        'rounded-lg px-3 py-2 text-xs font-bold transition-colors duration-200 ease-[var(--ease-out)]',
        active ? 'bg-cream text-studio' : 'text-cream/45 hover:text-cream/80',
      )}
    >
      {children}
    </button>
  )
}
