import { create } from 'zustand'
import { runAgent, type AgentTurn, type AgentUi } from '../../lib/ai-agent'
import { isAiConfigured } from '../../lib/ai'
import { createAiPreviewDataUrl } from '../../lib/image'
import { useEditorStore } from '../../store/editor-store'
import { usePlatformStatus } from './use-platform-status'

export interface ChatItem {
  id: number
  kind: 'user' | 'assistant' | 'tool' | 'error'
  text: string
  ok?: boolean
}

interface ChatStore {
  items: ChatItem[]
  busy: boolean
  push: (item: Omit<ChatItem, 'id'>) => void
  clear: () => void
}

let nextId = 1
let activeRun: AbortController | null = null

/** One conversation shared by the canvas prompt bar and the chat panel. */
export const useChatStore = create<ChatStore>((set) => ({
  items: [],
  busy: false,
  push: (item) => set((state) => ({ items: [...state.items, { ...item, id: nextId++ }] })),
  clear: () => set({ items: [] }),
}))

// A new photo starts a new conversation and cancels any run still in flight.
let lastImage = useEditorStore.getState().image
useEditorStore.subscribe((state) => {
  if (state.image !== lastImage) {
    lastImage = state.image
    activeRun?.abort()
    activeRun = null
    useChatStore.setState({ items: [], busy: false })
  }
})

export function useAgentChat(ui: AgentUi) {
  const image = useEditorStore((state) => state.image)
  const config = useEditorStore((state) => state.aiConfig)
  const platform = usePlatformStatus()
  const { items, busy, clear } = useChatStore()
  const usable = config.mode === 'platform' ? platform?.enabled === true : isAiConfigured(config)

  /** Returns false when nothing was sent (not ready, empty, or already busy). */
  const send = async (rawPrompt: string): Promise<boolean> => {
    const prompt = rawPrompt.trim()
    const store = useChatStore.getState()
    if (!prompt || store.busy || !image || !usable) return false
    const history: AgentTurn[] = store.items
      .filter((item) => item.kind === 'user' || item.kind === 'assistant')
      .map((item) => ({ role: item.kind as 'user' | 'assistant', text: item.text }))
    store.push({ kind: 'user', text: prompt })
    useChatStore.setState({ busy: true })
    const controller = new AbortController()
    activeRun = controller
    const timeout = window.setTimeout(() => controller.abort(), 90_000)
    try {
      const reply = await runAgent({
        config,
        history,
        prompt,
        imageDataUrl: createAiPreviewDataUrl(image),
        ui,
        signal: controller.signal,
        onToolResult: (_name, result) => useChatStore.getState().push({ kind: 'tool', text: result.label, ok: result.ok }),
      })
      useChatStore.getState().push({ kind: 'assistant', text: reply })
    } catch (cause) {
      if (activeRun !== controller) return true // superseded by a new photo
      const aborted = cause instanceof DOMException && cause.name === 'AbortError'
      useChatStore.getState().push({
        kind: 'error',
        text: aborted ? 'That took too long. Your edits so far are kept.' : cause instanceof Error ? cause.message : 'The agent could not finish.',
      })
    } finally {
      window.clearTimeout(timeout)
      if (activeRun === controller) {
        activeRun = null
        useChatStore.setState({ busy: false })
      }
    }
    return true
  }

  return { items, busy, usable, clear, send, hasImage: Boolean(image) }
}
