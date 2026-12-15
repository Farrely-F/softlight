import type { SVGProps } from 'react'

/** Softlight's agent mark: a camera lens catching a glint of light. Draws in currentColor like a lucide icon. */
export function LensIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.2a4.8 4.8 0 1 0 4.8 4.8" opacity="0.5" />
      <path d="M6.2 10.2a6 6 0 0 1 3.9-3.9" />
      <circle cx="16.6" cy="7.4" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  )
}
