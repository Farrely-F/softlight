import { lazy, Suspense, useEffect } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Toaster, toast } from 'sonner'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { LandingPage } from './pages/landing-page'
import { useEditorStore } from './store/editor-store'

const EditorPage = lazy(() => import('./pages/editor-page').then((module) => ({ default: module.EditorPage })))

export function App() {
  const view = useEditorStore((state) => state.view)
  const setView = useEditorStore((state) => state.setView)
  const reduceMotion = useReducedMotion()

  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError(error) {
      console.error('Service worker registration failed', error)
    },
  })

  useEffect(() => {
    if (!needRefresh) return
    toast('A new version of Softlight is ready.', {
      duration: Number.POSITIVE_INFINITY,
      action: {
        label: 'Update',
        onClick: () => {
          void updateServiceWorker(true)
        },
      },
    })
  }, [needRefresh, updateServiceWorker])

  // View state stays in the store; history only mirrors it so iOS swipe-back works.
  useEffect(() => {
    window.history.replaceState({ view: useEditorStore.getState().view }, '')
    const handlePopState = (event: PopStateEvent) => {
      const next = (event.state as { view?: string } | null)?.view === 'editor' ? 'editor' : 'home'
      setView(next)
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [setView])

  useEffect(() => {
    if (view === 'editor' && window.history.state?.view !== 'editor') {
      window.history.pushState({ view: 'editor' }, '')
    } else if (view === 'home' && window.history.state?.view === 'editor') {
      window.history.back()
    }
  }, [view])

  useEffect(() => {
    if (view === 'home') window.scrollTo(0, 0)
  }, [view])

  const enter = reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }
  const enterTo = { opacity: 1, y: 0 }
  const exit = reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }
  const transition = { duration: reduceMotion ? 0.14 : 0.22, ease: [0.23, 1, 0.32, 1] as const }

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        {view === 'home' ? (
          <motion.div key="home" initial={enter} animate={enterTo} exit={exit} transition={transition}>
            <LandingPage />
          </motion.div>
        ) : (
          <motion.div key="editor" className="h-dvh overflow-hidden" initial={enter} animate={enterTo} exit={exit} transition={transition}>
            <Suspense fallback={<div className="studio-texture h-dvh" />}>
              <EditorPage />
            </Suspense>
          </motion.div>
        )}
      </AnimatePresence>

      <Toaster
        position="bottom-center"
        theme="dark"
        toastOptions={{
          style: {
            background: '#1e1e1e',
            border: '1px solid rgba(255,255,255,.1)',
            color: '#f4f1ef',
          },
        }}
      />
    </>
  )
}
