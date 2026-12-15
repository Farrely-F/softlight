import type { ComponentProps } from 'react'
import { cn } from '../../lib/cn'

// Shared text-field styling (shadcn-style primitives, no Radix needed).
// 16px on touch screens stops iOS Safari from zooming the page on focus; the global
// :focus-visible outline is switched off for fields in index.css and replaced by this ring.
const field =
  'w-full rounded-[8px] border border-white/10 bg-[#141414] px-2.5 text-[16px] text-cream placeholder:text-cream/30 transition-[border-color,box-shadow] duration-150 focus-visible:border-white/30 focus-visible:ring-[3px] focus-visible:ring-white/10 disabled:cursor-not-allowed disabled:opacity-50 sm:text-[12px]'

export function Input({ className, type = 'text', ...props }: ComponentProps<'input'>) {
  return <input type={type} className={cn(field, 'h-10 sm:h-8', className)} {...props} />
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(field, 'min-h-11 resize-none py-2.5 leading-snug sm:text-[13px]', className)} {...props} />
}
