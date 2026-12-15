import { useRef, type ReactNode } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { ArrowUpRight } from 'lucide-react'
import { Logo } from '../ui/logo'
import { assetUrl } from '../../lib/samples'

const REPO = ((import.meta.env.VITE_REPO_URL as string | undefined) || 'https://github.com/Farrely-F/softlight').replace(/\/$/, '')

interface SceneFooterProps {
  hasPhoto: boolean
  onChoose: () => void
  onSample: () => void
  onOpenEditor: () => void
}

/**
 * The close. Link columns sit on clean ground while an engraved scene rises from the
 * bottom edge and the sun behind it comes up as the footer scrolls into view:
 * the page ends on the one thing the product is about, light.
 */
export function SceneFooter({ hasPhoto, onChoose, onSample, onOpenEditor }: SceneFooterProps) {
  const reduceMotion = useReducedMotion() ?? false
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end end'] })

  const sceneY = useTransform(scrollYProgress, [0, 1], [70, 0])
  const sceneScale = useTransform(scrollYProgress, [0, 1], [1.06, 1])
  const sunOpacity = useTransform(scrollYProgress, [0.15, 0.95], [0, 1])
  const bloom = useTransform(scrollYProgress, [0, 1], [0.55, 1.1])
  const motionOn = !reduceMotion

  return (
    <footer ref={ref} className="relative z-10 overflow-hidden">
      <div className="relative mx-auto grid w-full max-w-[1400px] gap-12 px-5 pt-14 sm:px-8 lg:grid-cols-[1fr_auto] lg:gap-24 lg:px-12 lg:pt-16">
        <div className="max-w-[44ch]">
          <Logo tone="light" />
          <p className="mt-5 text-[17px] leading-[1.5] text-cream/70">Softlight makes photo presets calm, from the first look to the final export.</p>
          <p className="mt-10 text-[15px] text-cream/90">Softlight &copy; 2026. Good light, built in the open.</p>
          <p className="mt-2 text-[13px] text-cream/50">MIT licensed. Sample photos from Unsplash.</p>
        </div>

        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-14 gap-y-10 sm:grid-cols-3">
          <Column title="Explore">
            <FooterLink href="#flow">Workflow</FooterLink>
            <FooterLink href="#grade">Eleven numbers</FooterLink>
            <FooterLink href="#looks">Looks</FooterLink>
            <FooterLink href="#privacy">Privacy</FooterLink>
          </Column>
          <Column title="Studio">
            <FooterButton onClick={onChoose}>Choose a photo</FooterButton>
            <FooterButton onClick={onSample}>Try the sample</FooterButton>
            {hasPhoto && <FooterButton onClick={onOpenEditor}>Open editor</FooterButton>}
          </Column>
          <Column title="Project">
            <FooterLink href={REPO} external>
              Source code
            </FooterLink>
            <FooterLink href={`${REPO}/blob/main/LICENSE`} external>
              MIT license
            </FooterLink>
            <FooterLink href={`${REPO}/issues`} external>
              Report an issue
            </FooterLink>
            <FooterLink href={`${REPO}/blob/main/CONTRIBUTING.md`} external>
              Contribute
            </FooterLink>
          </Column>
        </nav>
      </div>

      <div className="pointer-events-none relative mt-4 h-[290px] overflow-hidden sm:h-[330px] lg:h-[39vw] lg:max-h-[640px] [mask-image:linear-gradient(to_bottom,transparent,#000_48%)]" aria-hidden="true">
        {/* Sized by the picture's own proportions so the glow can sit exactly on its sun. */}
        <motion.div
          className="absolute bottom-0 left-1/2 aspect-[1535/672] w-[max(125%,900px)] -translate-x-1/2"
          style={motionOn ? { y: sceneY, scale: sceneScale, transformOrigin: '61% 100%' } : undefined}
        >
          <motion.div
            className="absolute left-[61%] top-[53%] aspect-square w-[30%] -translate-x-1/2 -translate-y-1/2"
            style={motionOn ? { opacity: sunOpacity, scale: bloom } : undefined}
          >
            <div className="size-full rounded-full bg-[radial-gradient(circle,rgba(250,240,224,.16)_0%,rgba(250,240,224,.05)_30%,transparent_62%)]" />
          </motion.div>
          <img
            src={assetUrl('footer/scene-a.png')}
            alt=""
            draggable={false}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 size-full mix-blend-screen"
            style={{
              opacity: 0.55,
              filter: 'sepia(.06) brightness(.82) contrast(.9)',
                          }}
          />
        </motion.div>
      </div>
    </footer>
  )
}

function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="text-[17px] font-medium tracking-[-0.01em] text-cream">{title}</h2>
      <ul className="mt-5 space-y-3.5">{children}</ul>
    </div>
  )
}

const linkClass = 'inline-flex items-center gap-1 text-[15px] text-cream/60 transition-colors hover:text-cream'

function FooterLink({ href, external, children }: { href: string; external?: boolean; children: ReactNode }) {
  return (
    <li>
      <a href={href} className={linkClass} {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}>
        {children}
        {external && <ArrowUpRight className="size-3.5" />}
      </a>
    </li>
  )
}

function FooterButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <li>
      <button type="button" onClick={onClick} className={linkClass}>
        {children}
      </button>
    </li>
  )
}
