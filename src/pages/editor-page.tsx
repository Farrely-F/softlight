import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Download, ImagePlus, Loader2, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { useEditorStore } from '../store/editor-store'
import { Logo } from '../components/ui/logo'
import { LensIcon } from '../components/ui/lens-icon'
import { FileDropZone } from '../components/ui/file-drop-zone'
import { PresetPanel } from '../components/editor/preset-panel'
import { CanvasStage } from '../components/editor/canvas-stage'
import { AdjustPanel } from '../components/editor/adjust-panel'
import { ExportSheet } from '../components/editor/export-sheet'
import { HistoryPopover } from '../components/editor/history-panel'
import { CanvasPromptBar } from '../components/editor/canvas-prompt-bar'
import { AiChatDrawer } from '../components/editor/ai-chat-drawer'
import { MobileDock, MobileSheet, type SheetTab } from '../components/editor/mobile-sheet'
import { SHEET_SNAPS } from '../components/editor/sheet-constants'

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
  const [chatOpen, setChatOpen] = useState(false)
  const [sheetTab, setSheetTab] = useState<SheetTab>('presets')
  const [sheetOpen, setSheetOpen] = useState(true)
  const stageRef = useRef<HTMLDivElement>(null)
  const [stageInset, setStageInset] = useState(0)
  const [snap, setSnap] = useState<number | string | null>(SHEET_SNAPS[0])

  const closeExport = useCallback(() => setExportOpen(false), [])
  const closeChat = useCallback(() => setChatOpen(false), [])
  const openSheet = useCallback((tab: SheetTab) => {
    setSheetTab(tab)
    setSnap(tab === 'ai' ? SHEET_SNAPS[1] : SHEET_SNAPS[0])
    setSheetOpen(true)
  }, [])
  // Keep the photo stage exactly above the sheet (only at the low snap; expanding just covers it).
  const handleSheetTop = useCallback((top: number | null) => {
    if (top === null) return setStageInset(0)
    const stage = stageRef.current
    if (!stage || top < window.innerHeight * 0.5) return
    setStageInset(Math.max(0, Math.round(stage.getBoundingClientRect().bottom - top)))
  }, [])
  const openChat = useCallback(() => (isDesktop ? setChatOpen(true) : openSheet('ai')), [isDesktop, openSheet])
  const agentUi = useMemo(() => ({ openExport: () => { setChatOpen(false); setSheetOpen(false); setExportOpen(true) } }), [])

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

  const promptBar = <CanvasPromptBar ui={agentUi} onSetup={openChat} />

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
              {isDesktop && <HistoryPopover />}
              <button
                type="button"
                onClick={openChat}
                aria-label="Open AI agent"
                title="AI agent"
                className="pressable inline-flex size-8 items-center justify-center gap-1.5 rounded-[8px] border border-[#f472d0]/25 bg-[#f472d0]/10 text-[#f472d0] hover:border-[#f472d0]/40 sm:w-auto sm:px-2.5"
              >
                <LensIcon className="size-3.5" />
                <span className="hidden text-[11px] font-medium sm:inline">AI agent</span>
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
          <CanvasStage cropOpen={cropOpen} onToggleCrop={() => setCropOpen((open) => !open)} footer={promptBar} />
          <AdjustPanel />
        </div>
      ) : (
        <div className="studio-texture flex min-h-0 flex-1 flex-col">
          {/* The photo gets the whole screen; while the sheet sits at its low snap the stage shrinks above it. */}
          <div ref={stageRef} className="flex min-h-0 flex-1 flex-col" style={{ paddingBottom: sheetOpen ? stageInset : 0 }}>
            <CanvasStage cropOpen={cropOpen} onToggleCrop={() => setCropOpen((open) => !open)} footer={promptBar} />
          </div>
          <MobileDock onOpen={openSheet} />
        </div>
      )}

      {!isDesktop && image && (
        <MobileSheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          tab={sheetTab}
          onTab={setSheetTab}
          snap={snap}
          onSnap={setSnap}
          ui={agentUi}
          onTop={handleSheetTop}
        />
      )}

      <ExportSheet open={exportOpen} onClose={closeExport} />
      {image && isDesktop && <AiChatDrawer open={chatOpen} onClose={closeChat} ui={agentUi} />}
    </div>
  )
}
