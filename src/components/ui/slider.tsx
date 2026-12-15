import { useId, type CSSProperties } from 'react'
import { cn } from '../../lib/cn'

interface SliderProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  displayValue: string
  hint?: string
  onValueChange: (value: number) => void
  className?: string
  disabled?: boolean
  accent?: 'tangerine' | 'cream'
}

export function Slider({
  label,
  value,
  min,
  max,
  step,
  displayValue,
  hint,
  onValueChange,
  className,
  disabled = false,
  accent = 'tangerine',
}: SliderProps) {
  const id = useId()
  const safeValue = Math.min(max, Math.max(min, value))
  const percent = ((safeValue - min) / (max - min)) * 100
  const bipolar = min < 0 && max > 0
  const start = bipolar ? (safeValue < 0 ? percent : 50) : 0
  const end = bipolar ? (safeValue < 0 ? 50 : percent) : percent

  return (
    <div className={cn('group/slider', className)}>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[11px] font-semibold tracking-[0.16em] text-cream/55 uppercase">
          {label}
        </label>
        <output htmlFor={id} className="font-mono text-[11px] tabular-nums text-cream/80">
          {displayValue}
        </output>
      </div>
      <input
        id={id}
        type="range"
        className="soft-range"
        min={min}
        max={max}
        step={step}
        value={safeValue}
        disabled={disabled}
        aria-valuetext={`${label}: ${displayValue}`}
        title={hint}
        onChange={(event) => onValueChange(Number(event.target.value))}
        style={
          {
            '--start': `${start}%`,
            '--end': `${end}%`,
            '--accent': accent === 'cream' ? 'var(--color-cream)' : 'var(--color-tangerine)',
          } as CSSProperties
        }
      />
    </div>
  )
}
