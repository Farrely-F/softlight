import { matchLook, type Pixels } from './match'
import { PRESETS } from '../presets'

self.onmessage = (event: MessageEvent<{ id: number; target: Pixels; reference: Pixels }>) => {
  const { id, target, reference } = event.data
  try {
    self.postMessage({ id, result: matchLook(target, reference, PRESETS) })
  } catch (cause) {
    self.postMessage({ id, error: cause instanceof Error ? cause.message : 'Matching failed.' })
  }
}
