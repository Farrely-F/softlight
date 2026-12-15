import { useRef, useState, type ReactNode } from 'react'
import { ImagePlus } from 'lucide-react'
import { cn } from '../../lib/cn'

interface FileDropZoneProps {
  onFile: (file: File) => void
  loading?: boolean
  variant?: 'hero' | 'compact'
  children?: ReactNode
  className?: string
}

export function FileDropZone({ onFile, loading = false, variant = 'hero', children, className }: FileDropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragActive, setDragActive] = useState(false)

  const handleFiles = (files: FileList | null) => {
    const file = files?.[0]
    if (file) onFile(file)
  }

  return (
    <label
      onDragOver={(event) => {
        event.preventDefault()
        setDragActive(true)
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={(event) => {
        event.preventDefault()
        setDragActive(false)
        handleFiles(event.dataTransfer.files)
      }}
      className={cn(
        'group relative flex cursor-pointer flex-col items-center justify-center rounded-[1.5rem] border border-dashed text-center transition-colors duration-200 ease-[var(--ease-out)] focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-tangerine',
        dragActive
          ? 'border-tangerine bg-tangerine/10'
          : 'border-studio-line bg-studio-raised/45 hover:border-cream/25 hover:bg-studio-raised/70',
        variant === 'hero' ? 'min-h-[230px] gap-4 px-6 py-10' : 'min-h-[180px] gap-3 px-5 py-8',
        className,
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*,.heic,.heif"
        className="sr-only"
        disabled={loading}
        onChange={(event) => {
          handleFiles(event.target.files)
          event.target.value = ''
        }}
      />
      <span className="grid size-12 place-items-center rounded-full border border-studio-line bg-studio text-tangerine transition-transform duration-200 ease-[var(--ease-out)] group-hover:scale-[1.04]">
        <ImagePlus className="size-5" />
      </span>
      <span className="block">
        <span className="block font-display text-[23px] leading-tight text-cream">
          {loading ? 'Opening your photo…' : 'Drop a photo here'}
        </span>
        <span className="mt-1 block text-xs leading-relaxed text-cream/45">
          or <span className="font-semibold text-cream/80 underline decoration-cream/25 underline-offset-4">choose one from your device</span>
        </span>
        <span className="mt-2 block text-[10px] tracking-wide text-cream/30">JPG · PNG · WebP · HEIC · stays on this device</span>
      </span>
      {children}
    </label>
  )
}
