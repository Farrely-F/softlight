import { useRef, type ReactNode } from 'react'
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'motion/react'

/**
 * Privacy act: a statement that brightens word by word while the frame holds,
 * then hands over to whatever `after` carries (cards, the close).
 */
export function ScrollRead({ lead, text, after }: { lead: ReactNode; text: string; after: ReactNode }) {
  const reduceMotion = useReducedMotion() ?? false
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const words = text.split(' ')

  // Words read in the first 62% of the span; the cards rise over the rest.
  const cardsY = useTransform(scrollYProgress, [0.62, 0.84], [48, 0])
  const cardsOpacity = useTransform(scrollYProgress, [0.62, 0.8], [0, 1])

  return (
    <section id="privacy" ref={ref} className="relative" style={reduceMotion ? undefined : { height: '220svh' }}>
      <div className={reduceMotion ? 'py-16' : 'sticky top-[10svh] flex min-h-[80svh] items-center'}>
        <div className="mx-auto grid w-full max-w-[1400px] gap-8 px-5 sm:px-8 lg:grid-cols-[1.1fr_.9fr] lg:items-center lg:px-12">
          <div>
            {lead}
            <p className="mt-5 max-w-[34ch] text-[20px] leading-[1.45] font-medium tracking-[-0.02em] sm:text-[24px]">
              {words.map((word, index) => (
                <Word key={`${word}-${index}`} progress={scrollYProgress} index={index} total={words.length} still={reduceMotion}>
                  {word}
                </Word>
              ))}
            </p>
          </div>
          <motion.div style={reduceMotion ? undefined : { y: cardsY, opacity: cardsOpacity }}>{after}</motion.div>
        </div>
      </div>
    </section>
  )
}

function Word({ progress, index, total, still, children }: { progress: MotionValue<number>; index: number; total: number; still: boolean; children: ReactNode }) {
  const start = (index / total) * 0.5
  const opacity = useTransform(progress, [start, start + 0.12], [0.18, 1])
  return (
    <>
      <motion.span style={still ? undefined : { opacity }} className="text-cream">
        {children}
      </motion.span>{' '}
    </>
  )
}
