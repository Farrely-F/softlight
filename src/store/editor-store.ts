import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AiConfig } from '../lib/ai'
import { DEFAULT_AI_CONFIG, normalizeAiConfig } from '../lib/ai'
import { loadSessionKey, saveSessionKey } from '../lib/secure-key'
import { ADJUSTMENT_META, clampAdjustment, neutralAdjustments } from '../lib/adjustments'
import { createTimeline, recordEdit, restoreEntry, type EditSnapshot, type HistoryEntry, type Timeline } from '../lib/history'
import { loadImageFile, loadImageFromUrl } from '../lib/image'
import { getPreset } from '../presets'
import {
  DEFAULT_CROP,
  ADJUSTMENT_KEYS,
  type AdjustmentKey,
  type Adjustments,
  type AspectRatio,
  type CropState,
  type LoadedImage,
  type PhotoType,
  type Vibe,
} from '../types'

interface EditorState {
  view: 'home' | 'editor'
  image: LoadedImage | null
  loading: boolean
  error: string | null
  presetId: string | null
  strength: number
  manual: Adjustments
  crop: CropState
  favorites: string[]
  recent: string[]
  photoType: PhotoType
  vibe: Vibe
  showOriginal: boolean
  aiConfig: AiConfig
  history: HistoryEntry[]
  historyCurrentId: number
  /** A photo whose look the user wants to copy. Kept in memory only. */
  reference: LoadedImage | null

  setView: (view: 'home' | 'editor') => void
  loadFile: (file: File) => Promise<boolean>
  loadSample: (url: string, name: string) => Promise<boolean>
  clearImage: () => void
  applyPreset: (id: string) => void
  clearPreset: () => void
  setStrength: (strength: number) => void
  setEffectiveValue: (key: AdjustmentKey, value: number) => void
  resetAdjustments: () => void
  resetAll: () => void
  setCrop: (patch: Partial<CropState>) => void
  setAspect: (aspect: AspectRatio) => void
  resetCrop: () => void
  toggleFavorite: (id: string) => void
  setPhotoType: (photoType: PhotoType) => void
  setVibe: (vibe: Vibe) => void
  setShowOriginal: (show: boolean) => void
  setAiConfig: (patch: Partial<AiConfig>) => void
  restoreHistory: (id: number) => void
  loadReference: (file: File) => Promise<boolean>
  clearReference: () => void
  /** Applies a matched look: optional preset base plus the final slider values. */
  applyLook: (presetId: string | null, effective: Adjustments, label?: string) => void
}

const initialEdits = {
  presetId: null as string | null,
  strength: 0,
  manual: neutralAdjustments(),
  crop: { ...DEFAULT_CROP },
  photoType: 'any' as PhotoType,
  vibe: 'clean' as Vibe,
  showOriginal: false,
}

const snapshotOf = (state: Pick<EditorState, 'presetId' | 'strength' | 'manual' | 'crop'>): EditSnapshot => ({
  presetId: state.presetId,
  strength: state.strength,
  manual: state.manual,
  crop: state.crop,
})

const freshHistory = () => {
  const timeline = createTimeline(snapshotOf({ ...initialEdits, manual: neutralAdjustments(), crop: { ...DEFAULT_CROP } }))
  return { history: timeline.entries, historyCurrentId: timeline.currentId }
}

export const useEditorStore = create<EditorState>()(
  persist(
    (set, get) => {
      /** Appends the current edit state to the timeline (see lib/history.ts). */
      const record = (label: string, key?: string) => {
        const state = get()
        const timeline: Timeline = { entries: state.history, currentId: state.historyCurrentId, nextId: Math.max(0, ...state.history.map((entry) => entry.id)) + 1 }
        const next = recordEdit(timeline, snapshotOf(state), label, key)
        if (next !== timeline) set({ history: next.entries, historyCurrentId: next.currentId })
      }

      return {
      view: 'home',
      image: null,
      loading: false,
      error: null,
      favorites: [],
      recent: [],
      aiConfig: { ...DEFAULT_AI_CONFIG, apiKey: loadSessionKey() },
      reference: null,
      ...initialEdits,
      ...freshHistory(),

      setView: (view) => set({ view }),

      loadFile: async (file) => {
        set({ loading: true, error: null })
        try {
          const image = await loadImageFile(file)
          set({
            image,
            view: 'editor',
            loading: false,
            error: null,
            ...initialEdits,
            manual: neutralAdjustments(),
            crop: { ...DEFAULT_CROP },
            ...freshHistory(),
          })
          return true
        } catch (cause) {
          set({
            loading: false,
            error: cause instanceof Error ? cause.message : 'That image could not be loaded.',
          })
          return false
        }
      },

      loadSample: async (url, name) => {
        set({ loading: true, error: null })
        try {
          const image = await loadImageFromUrl(url, name)
          set({
            image,
            view: 'editor',
            loading: false,
            error: null,
            ...initialEdits,
            manual: neutralAdjustments(),
            crop: { ...DEFAULT_CROP },
            ...freshHistory(),
          })
          return true
        } catch (cause) {
          set({
            loading: false,
            error: cause instanceof Error ? cause.message : 'That sample photo could not be loaded.',
          })
          return false
        }
      },

      clearImage: () => set({ ...initialEdits, ...freshHistory(), image: null, error: null, view: 'home', manual: neutralAdjustments(), crop: { ...DEFAULT_CROP } }),

      applyPreset: (id) => {
        const preset = getPreset(id)
        if (!preset) return
        const recent = [id, ...get().recent.filter((item) => item !== id)].slice(0, 6)
        set({
          presetId: id,
          strength: preset.recommendedStrength,
          manual: neutralAdjustments(),
          recent,
        })
        record(`Applied ${preset.name}`)
      },

      clearPreset: () => {
        set({ presetId: null, strength: 0 })
        record('Removed preset')
      },

      setStrength: (strength) => {
        set({ strength: Math.min(1, Math.max(0, strength)) })
        record(`Preset strength ${Math.round(get().strength * 100)}%`, 'strength')
      },

      setEffectiveValue: (key, value) => {
        const state = get()
        const preset = getPreset(state.presetId)
        const base = preset ? preset.params[key] * state.strength : 0
        const clamped = clampAdjustment(key, value)
        set({
          manual: {
            ...state.manual,
            [key]: clamped - base,
          },
        })
        record(`Adjusted ${ADJUSTMENT_META[key].label}`, `adj:${key}`)
      },

      resetAdjustments: () => {
        const state = get()
        const preset = getPreset(state.presetId)
        set({ manual: neutralAdjustments(), strength: preset ? preset.recommendedStrength : 0 })
        record('Reset sliders')
      },

      resetAll: () => {
        set({
          presetId: null,
          strength: 0,
          manual: neutralAdjustments(),
          crop: { ...DEFAULT_CROP },
          showOriginal: false,
        })
        record('Reset all edits')
      },

      setCrop: (patch) => {
        const next = { ...get().crop, ...patch }
        if (patch.zoom !== undefined) next.zoom = Math.min(4, Math.max(1, patch.zoom))
        if (patch.offsetX !== undefined) next.offsetX = Math.min(1, Math.max(-1, patch.offsetX))
        if (patch.offsetY !== undefined) next.offsetY = Math.min(1, Math.max(-1, patch.offsetY))
        set({ crop: next })
        if (patch.zoom !== undefined) record('Zoomed', 'zoom')
        else if (patch.offsetX !== undefined || patch.offsetY !== undefined) record('Moved crop', 'pan')
        else if (patch.rotation !== undefined) record('Rotated')
        else if (patch.flipX !== undefined || patch.flipY !== undefined) record('Flipped')
        else record('Changed crop')
      },

      setAspect: (aspect) => {
        set({ crop: { ...get().crop, aspect, offsetX: 0, offsetY: 0 } })
        record(`Crop ${aspect === 'original' ? 'original ratio' : aspect}`)
      },

      resetCrop: () => {
        set({ crop: { ...DEFAULT_CROP } })
        record('Reset crop')
      },

      toggleFavorite: (id) => {
        const favorites = get().favorites
        set({
          favorites: favorites.includes(id) ? favorites.filter((item) => item !== id) : [...favorites, id],
        })
      },

      setPhotoType: (photoType) => set({ photoType }),
      setVibe: (vibe) => set({ vibe }),
      setShowOriginal: (showOriginal) => set({ showOriginal }),

      setAiConfig: (patch) => {
        // The API key never reaches localStorage via the persisted store; it lives in sessionStorage.
        if (patch.apiKey !== undefined) saveSessionKey(patch.apiKey)
        set({ aiConfig: { ...get().aiConfig, ...patch } })
      },

      loadReference: async (file) => {
        try {
          const reference = await loadImageFile(file, file.name)
          set({ reference })
          return true
        } catch (cause) {
          set({ error: cause instanceof Error ? cause.message : 'That reference photo could not be loaded.' })
          return false
        }
      },

      clearReference: () => set({ reference: null }),

      applyLook: (presetId, effective, label = 'Matched a reference look') => {
        const preset = getPreset(presetId)
        const strength = preset ? preset.recommendedStrength : 0
        const manual = neutralAdjustments()
        for (const key of ADJUSTMENT_KEYS) {
          const base = preset ? preset.params[key] * strength : 0
          manual[key] = clampAdjustment(key, effective[key]) - base
        }
        const recent = preset ? [preset.id, ...get().recent.filter((item) => item !== preset.id)].slice(0, 6) : get().recent
        set({ presetId: preset ? preset.id : null, strength, manual, recent })
        record(label)
      },

      restoreHistory: (id) => {
        const state = get()
        const timeline: Timeline = { entries: state.history, currentId: state.historyCurrentId, nextId: Math.max(0, ...state.history.map((entry) => entry.id)) + 1 }
        const restored = restoreEntry(timeline, id)
        if (!restored) return
        set({
          ...restored.snapshot,
          showOriginal: false,
          history: restored.timeline.entries,
          historyCurrentId: restored.timeline.currentId,
        })
      },
    }},
    {
      name: 'softlight-preferences',
      partialize: (state) => ({
        favorites: state.favorites,
        recent: state.recent,
        aiConfig: { ...state.aiConfig, apiKey: '' },
      }),
      merge: (persistedState, currentState) => {
        const persisted = persistedState as Partial<EditorState>
        return {
          ...currentState,
          ...persisted,
          aiConfig: { ...normalizeAiConfig(persisted.aiConfig), apiKey: loadSessionKey() },
        }
      },
    },
  ),
)

export const selectActivePreset = (state: EditorState) => getPreset(state.presetId)
