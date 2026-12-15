import { useRef, type ReactNode } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'

/**
 * Scroll-scrubbed entrance: the element settles as it travels from the bottom
 * edge of the viewport up to `settle` of the way up. No timers, no replay.
 */
export function ScrollIn({ children, settle = 0.78, from = 36, className }: { children: ReactNode; settle?: number; from?: number; className?: string }) {
  const reduceMotion = useReducedMotion() ?? false
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', `start ${settle}`] })
  const y = useTransform(scrollYProgress, [0, 1], [from, 0])
  const scale = useTransform(scrollYProgress, [0, 1], [0.96, 1])
  const opacity = useTransform(scrollYProgress, [0, 0.7], [0, 1])

  return (
    <motion.div ref={ref} className={className} style={reduceMotion ? undefined : { y, scale, opacity }}>
      {children}
    </motion.div>
  )
}
