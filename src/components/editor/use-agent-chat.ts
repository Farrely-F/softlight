import { create } from 'zustand'
import { runAgent, type AgentTurn, type AgentUi } from '../../lib/ai-agent'
import { isAiConfigured } from '../../lib/ai'
import { createAiPreviewDataUrl } from '../../lib/image'
import { matchReferenceLocally, referenceNotes } from '../../lib/match-actions'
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

const NO_UI: AgentUi = { openExport: () => {} }

export function useAgentChat(ui: AgentUi = NO_UI) {
  const image = useEditorStore((state) => state.image)
  const config = useEditorStore((state) => state.aiConfig)
  const platform = usePlatformStatus()
  const { items, busy, clear } = useChatStore()
  const usable = config.mode === 'platform' ? platform?.enabled === true : isAiConfigured(config)

  /**
   * Returns false when nothing was sent (not ready, empty, or already busy).
   * With a reference photo attached, an on-device match runs first (works without AI),
   * then the AI refines it when it is configured.
   */
  const send = async (rawPrompt: string): Promise<boolean> => {
    const store = useChatStore.getState()
    const reference = useEditorStore.getState().reference
    const prompt = rawPrompt.trim() || (reference ? 'Match the look of my reference photo.' : '')
    if (!prompt || store.busy || !image || (!usable && !reference)) return false

    const history: AgentTurn[] = store.items
      .filter((item) => item.kind === 'user' || item.kind === 'assistant')
      .map((item) => ({ role: item.kind as 'user' | 'assistant', text: item.text }))
    store.push({ kind: 'user', text: reference ? `${prompt} (with reference photo)` : prompt })
    useChatStore.setState({ busy: true })
    const controller = new AbortController()
    activeRun = controller
    const timeout = window.setTimeout(() => controller.abort(), 90_000)
    const push = useChatStore.getState().push
    try {
      let referenceInput: { dataUrl: string; notes: string } | undefined
      if (reference) {
        const match = await matchReferenceLocally(image, reference)
        if (activeRun !== controller) return true
        push({ kind: 'tool', text: `Matched on device · ${Math.round(match.result.closer * 100)}% closer`, ok: true })
        if (!usable) {
          push({
            kind: 'assistant',
            text: `Matched on device (${match.summary}). Connect AI in settings for a second pass that also catches grain, mood and split tones.`,
          })
          return true
        }
        referenceInput = { dataUrl: createAiPreviewDataUrl(reference), notes: referenceNotes(match) }
      }
      const reply = await runAgent({
        config,
        history,
        prompt,
        imageDataUrl: createAiPreviewDataUrl(image),
        reference: referenceInput,
        ui,
        signal: controller.signal,
        onToolResult: (_name, result) => useChatStore.getState().push({ kind: 'tool', text: result.label, ok: result.ok }),
      })
      push({ kind: 'assistant', text: reply })
    } catch (cause) {
      if (activeRun !== controller) return true // superseded by a new photo
      const aborted = cause instanceof DOMException && cause.name === 'AbortError'
      push({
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
