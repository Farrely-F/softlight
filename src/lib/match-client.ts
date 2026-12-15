import { PRESETS } from '../presets'
import { matchLook, type MatchResult, type Pixels } from './match'

let worker: Worker | null = null
let nextId = 1

/** Runs the matcher off the main thread; falls back to inline (after a paint) if workers are unavailable. */
export function runMatch(target: Pixels, reference: Pixels): Promise<MatchResult> {
  if (typeof Worker === 'undefined') return inline(target, reference)
  return new Promise<MatchResult>((resolve, reject) => {
    try {
      worker ??= new Worker(new URL('./match.worker.ts', import.meta.url), { type: 'module' })
    } catch {
      resolve(inline(target, reference))
      return
    }
    const id = nextId++
    const active = worker
    const cleanup = () => {
      active.removeEventListener('message', onMessage)
      active.removeEventListener('error', onError)
    }
    const onMessage = (event: MessageEvent<{ id: number; result?: MatchResult; error?: string }>) => {
      if (event.data.id !== id) return
      cleanup()
      if (event.data.result) resolve(event.data.result)
      else reject(new Error(event.data.error ?? 'Matching failed.'))
    }
    const onError = () => {
      cleanup()
      worker = null
      resolve(inline(target, reference))
    }
    active.addEventListener('message', onMessage)
    active.addEventListener('error', onError)
    active.postMessage({ id, target, reference })
  })
}

function inline(target: Pixels, reference: Pixels): Promise<MatchResult> {
  return new Promise((resolve, reject) => {
    window.setTimeout(() => {
      try {
        resolve(matchLook(target, reference, PRESETS))
      } catch (cause) {
        reject(cause instanceof Error ? cause : new Error('Matching failed.'))
      }
    }, 30)
  })
}
