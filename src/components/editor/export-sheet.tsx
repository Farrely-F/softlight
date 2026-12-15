import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Check, Download, HardDriveDownload, ImageDown, Loader2, Share2, X } from 'lucide-react'
import { toast } from 'sonner'
import { effectiveForPreset } from '../../lib/adjustments'
import { cn } from '../../lib/cn'
import {
  extensionForFormat,
  getSupportedExportFormats,
  renderExport,
  saveImage,
  type ExportResult,
} from '../../lib/export'
import { formatFileSize, stripExtension } from '../../lib/image'
import { getPreset } from '../../presets'
import { useEditorStore } from '../../store/editor-store'
import type { ExportFormat } from '../../types'
import { Slider } from '../ui/slider'

const FORMAT_META: Record<ExportFormat, { label: string; blurb: string }> = {
  'image/jpeg': { label: 'JPG', blurb: 'Small file, ideal for sharing.' },
  'image/png': { label: 'PNG', blurb: 'Lossless. Larger file.' },
  'image/webp': { label: 'WebP', blurb: 'Small and sharp. Modern browsers.' },
}

type Phase = 'idle' | 'rendering' | 'ready' | 'saving'

export function ExportSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const reduceMotion = useReducedMotion()
  const image = useEditorStore((state) => state.image)
  const presetId = useEditorStore((state) => state.presetId)
  const strength = useEditorStore((state) => state.strength)
  const manual = useEditorStore((state) => state.manual)
  const crop = useEditorStore((state) => state.crop)

  const [format, setFormat] = useState<ExportFormat>('image/jpeg')
  const [quality, setQuality] = useState(0.92)
  const [supported, setSupported] = useState<ExportFormat[]>(['image/jpeg', 'image/png'])
  const [phase, setPhase] = useState<Phase>('idle')
  const [result, setResult] = useState<ExportResult | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  const preset = getPreset(presetId)
  const effective = useMemo(() => effectiveForPreset(preset, strength, manual), [preset, strength, manual])

  useEffect(() => {
    let alive = true
    void getSupportedExportFormats().then((formats) => {
      if (!alive) return
      setSupported(formats)
      setFormat((current) => (formats.includes(current) ? current : (formats[0] ?? 'image/jpeg')))
    })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!result) {
      setPreviewUrl(null)
      return
    }
    const url = URL.createObjectURL(result.blob)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [result])

  useEffect(() => {
    if (!open) {
      setResult(null)
      setError(null)
      setPhase('idle')
      return
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    window.setTimeout(() => panelRef.current?.focus(), 0)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, onClose])

  const selectFormat = (next: ExportFormat) => {
    setFormat(next)
    setResult(null)
    setError(null)
    setPhase('idle')
  }

  const handleRender = async () => {
    if (!image) return
    setPhase('rendering')
    setError(null)
    setResult(null)
    try {
      const rendered = await renderExport(image, crop, effective, { format, quality })
      setResult(rendered)
      setPhase('ready')
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'The image could not be exported.'
      setError(message)
      setPhase('idle')
      toast.error(message)
    }
  }

  const handleSave = async () => {
    if (!image || !result) return
    setPhase('saving')
    const filename = `${stripExtension(image.name)}-softlight.${extensionForFormat(result.format)}`
    try {
      const outcome = await saveImage(result.blob, filename)
      if (outcome === 'downloaded') toast.success('Image downloaded.')
      else if (outcome === 'shared') toast.success('Image shared.')
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'The image could not be saved.')
    } finally {
      setPhase('ready')
    }
  }

  const busy = phase === 'rendering' || phase === 'saving'
  const canRender = Boolean(image) && !busy
  const canSave = Boolean(result) && !busy
  const isLossless = format === 'image/png'

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            aria-hidden="true"
            onClick={onClose}
            className="absolute inset-0 bg-black/65 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
          />
          <motion.div
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="export-title"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.99 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="relative z-10 max-h-[90svh] w-full max-w-md overflow-y-auto rounded-t-[20px] border border-white/10 bg-[#1e1e1e] p-5 shadow-[0_-24px_80px_-20px_rgba(0,0,0,0.9)] outline-none sm:rounded-[20px] sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="export-title" className="font-display text-[26px] leading-none text-cream">
                  Export
                </h2>
                <p className="mt-1.5 text-[12px] text-cream/40">Full-resolution render · nothing is uploaded.</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close export"
                className="pressable grid size-8 shrink-0 place-items-center rounded-[8px] border border-white/10 bg-[#141414] text-cream/50 hover:border-white/20 hover:text-cream"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <p className="mb-2 text-[11px] font-bold tracking-[0.18em] text-cream/40 uppercase">Format</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {supported.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => selectFormat(item)}
                      aria-pressed={format === item}
                      className={cn(
                        'pressable rounded-xl border px-2 py-2.5 text-center',
                        format === item
                          ? 'border-white/40 bg-white/[.08] text-cream'
                          : 'border-white/10 bg-[#141414] text-cream/50 hover:border-white/20 hover:text-cream',
                      )}
                    >
                      <span className="block text-xs font-bold">{FORMAT_META[item].label}</span>
                      <span className="mt-0.5 block text-[10px] text-cream/35">{item === 'image/jpeg' ? 'Sharing' : item === 'image/png' ? 'Lossless' : 'Compact'}</span>
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-[12px] text-cream/40">{FORMAT_META[format].blurb}</p>
              </div>

              <div className="rounded-[12px] border border-white/10 bg-[#141414] p-3">
                <Slider
                  label="Quality"
                  value={quality}
                  min={0.5}
                  max={1}
                  step={0.01}
                  displayValue={isLossless ? 'Lossless' : `${Math.round(quality * 100)}%`}
                  hint={isLossless ? 'PNG is always lossless.' : 'Higher keeps more detail and makes a larger file.'}
                  onValueChange={(value) => {
                    setQuality(value)
                    if (result) {
                      setResult(null)
                      setPhase('idle')
                    }
                  }}
                  disabled={isLossless}
                />
              </div>

              <div className="relative grid min-h-[168px] place-items-center overflow-hidden rounded-[12px] border border-white/10 bg-[#141414]">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Exported preview"
                    className="max-h-[240px] w-auto max-w-full object-contain"
                  />
                ) : (
                  <div className="px-6 py-8 text-center">
                    <span className="mx-auto grid size-10 place-items-center rounded-full border border-studio-line text-cream/35">
                      <ImageDown className="size-4" />
                    </span>
                    <p className="mt-3 text-xs font-semibold text-cream/70">
                      {busy && phase === 'rendering' ? 'Rendering your photo…' : 'Your export preview appears here.'}
                    </p>
                    <p className="mt-1 text-[12px] leading-relaxed text-cream/40">
                      Large photos can take a second or two on a phone.
                    </p>
                  </div>
                )}
                {phase === 'rendering' && (
                  <span className="absolute grid size-10 place-items-center rounded-full bg-black/50 text-[#4d9bea] backdrop-blur-sm">
                    <Loader2 className="size-5 animate-spin" />
                  </span>
                )}
              </div>

              {result && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-sage/25 bg-sage/10 px-3 py-2.5 text-[12px] text-cream/70">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-cream/85">
                    <Check className="size-3.5 text-sage" />
                    {result.width} × {result.height}
                  </span>
                  <span>{formatFileSize(result.blob.size)}</span>
                  {result.scaled && <span className="text-cream/40">Resized to fit your device&apos;s canvas limit.</span>}
                </div>
              )}

              {error && (
                <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/10 px-3 py-2.5 text-[12px] leading-relaxed text-red-100/85">
                  {error}
                </p>
              )}

              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={handleRender}
                  disabled={!canRender}
                  className="pressable inline-flex flex-1 items-center justify-center gap-2 rounded-[10px] border border-white/10 bg-[#141414] px-4 py-3 text-[12px] font-medium text-cream/80 hover:border-white/20 hover:text-cream disabled:opacity-40"
                >
                  {phase === 'rendering' ? <Loader2 className="size-4 animate-spin" /> : <HardDriveDownload className="size-4" />}
                  {phase === 'rendering' ? 'Rendering…' : result ? 'Render again' : 'Render preview'}
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={!canSave}
                  className="pressable inline-flex flex-1 items-center justify-center gap-2 rounded-[10px] bg-cream px-4 py-3 text-[12px] font-medium text-studio hover:bg-white disabled:opacity-40"
                >
                  {phase === 'saving' ? <Loader2 className="size-4 animate-spin" /> : result ? <Share2 className="size-4" /> : <Download className="size-4" />}
                  {phase === 'saving' ? 'Preparing…' : 'Save image'}
                </button>
              </div>
              <p className="text-center text-[12px] leading-relaxed text-cream/35">
                On iPhone, “Save image” opens the share sheet so you can save directly to Photos.
              </p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
