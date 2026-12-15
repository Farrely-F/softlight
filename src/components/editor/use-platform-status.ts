import { useEffect, useState } from 'react'
import { fetchPlatformStatus, isAiConfigured, type PlatformStatus } from '../../lib/ai'
import { useEditorStore } from '../../store/editor-store'

let statusPromise: Promise<PlatformStatus> | null = null

/** Asks the optional server once per page load whether platform AI is enabled. */
export function usePlatformStatus(): PlatformStatus | null {
  const [status, setStatus] = useState<PlatformStatus | null>(null)
  useEffect(() => {
    let alive = true
    statusPromise ??= fetchPlatformStatus()
    void statusPromise.then((value) => {
      if (alive) setStatus(value)
      // First run on a server with platform AI and nothing configured by the user: use it by default.
      const { aiConfig, setAiConfig } = useEditorStore.getState()
      if (value.enabled && aiConfig.mode === 'custom' && !isAiConfigured(aiConfig)) setAiConfig({ mode: 'platform' })
      // Server lost platform AI since last visit: fall back instead of failing every request.
      if (!value.enabled && aiConfig.mode === 'platform') setAiConfig({ mode: 'custom' })
    })
    return () => {
      alive = false
    }
  }, [])
  return status
}
