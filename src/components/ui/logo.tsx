import { cn } from '../../lib/cn'

interface LogoProps {
  className?: string
  tone?: 'dark' | 'light'
  markOnly?: boolean
}

export function Logo({ className, tone = 'dark', markOnly = false }: LogoProps) {
  const textColor = tone === 'dark' ? 'text-ink' : 'text-cream'
  const markBg = tone === 'dark' ? 'bg-ink text-paper' : 'bg-cream text-studio'

  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <span className={cn('relative grid size-8 place-items-center rounded-full', markBg)} aria-hidden="true">
        <svg viewBox="0 0 32 32" className="size-5" fill="none">
          <circle cx="16" cy="16" r="9.25" stroke="currentColor" strokeWidth="1.4" opacity="0.55" />
          <path d="M16 6.5 L20.5 14.2 L16 16.4 L11.5 14.2 Z" fill="currentColor" />
          <path d="M24.4 11.5 L21.7 20.1 L18.4 17.8 L18.7 12.6 Z" fill="currentColor" opacity="0.72" />
          <path d="M21.4 22.8 L12.5 22.8 L13.2 18.8 L18.1 17.3 Z" fill="currentColor" opacity="0.46" />
          <path d="M9.7 22.1 L10.4 13.6 L14.2 15.3 L13.7 20.9 Z" fill="currentColor" opacity="0.32" />
          <path d="M6.9 12.6 L13.2 7.2 L16 10.8 L12.4 14.6 Z" fill="currentColor" opacity="0.58" />
          <circle cx="24.4" cy="8.2" r="1.2" fill="var(--color-tangerine)" />
        </svg>
      </span>
      {!markOnly && (
        <span className={cn('font-display text-[1.55rem] leading-none font-semibold tracking-[-0.035em]', textColor)}>
          Softlight
        </span>
      )}
    </span>
  )
}
