import { useId } from 'react'
import { cn } from '../../lib/cn'

interface LogoProps {
  className?: string
  tone?: 'dark' | 'light'
  markOnly?: boolean
}

// Camera iris: six curved blades around a round opening. Same geometry as public/favicon.svg.
const BLADES = 6
const R = 26
const H = 8
const f = (n: number) => n.toFixed(2)
const irisPaths = Array.from({ length: BLADES }, (_, i) => {
  const ac = Math.acos(H / R)
  const t0 = ((i * 360) / BLADES - 90) * (Math.PI / 180)
  const t1 = (((i + 1) * 360) / BLADES - 90) * (Math.PI / 180)
  const p0 = [H * Math.cos(t0), H * Math.sin(t0)]
  const p1 = [H * Math.cos(t1), H * Math.sin(t1)]
  const q0 = [R * Math.cos(t0 + ac), R * Math.sin(t0 + ac)]
  const q1 = [R * Math.cos(t1 + ac), R * Math.sin(t1 + ac)]
  return {
    d: `M${f(p0[0])} ${f(p0[1])} L${f(q0[0])} ${f(q0[1])} A${R} ${R} 0 0 1 ${f(q1[0])} ${f(q1[1])} L${f(p1[0])} ${f(p1[1])} A${H} ${H} 0 0 0 ${f(p0[0])} ${f(p0[1])} Z`,
    from: [R * Math.cos(t0 + ac / 2), R * Math.sin(t0 + ac / 2)],
    to: [H * Math.cos(t0 + Math.PI / BLADES), H * Math.sin(t0 + Math.PI / BLADES)],
  }
})

export function Logo({ className, tone = 'dark', markOnly = false }: LogoProps) {
  const textColor = tone === 'dark' ? 'text-ink' : 'text-cream'
  const uid = useId().replace(/:/g, '')

  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg viewBox="-27 -27 54 54" className="size-8 shrink-0" aria-hidden="true">
        <defs>
          {irisPaths.map((b, i) => (
            <linearGradient key={i} id={`${uid}${i}`} gradientUnits="userSpaceOnUse" x1={b.from[0]} y1={b.from[1]} x2={b.to[0]} y2={b.to[1]}>
              <stop offset="0" stopColor="#f4f1ef" />
              <stop offset="1" stopColor="#a9a29e" />
            </linearGradient>
          ))}
        </defs>
        {irisPaths.map((b, i) => (
          <path key={i} d={b.d} fill={`url(#${uid}${i})`} stroke="#090808" strokeWidth="1.5" strokeLinejoin="round" />
        ))}
        <circle r={H - 0.75} fill="#090808" />
      </svg>
      {!markOnly && (
        <span className={cn('font-display text-[1.55rem] leading-none font-semibold tracking-[-0.035em]', textColor)}>
          Softlight
        </span>
      )}
    </span>
  )
}
