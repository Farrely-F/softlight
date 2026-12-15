import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AiConfig } from '../lib/ai'
import { DEFAULT_AI_CONFIG, normalizeAiConfig } from '../lib/ai'
import { loadSessionKey, saveSessionKey } from '../lib/secure-key'
import { clampAdjustment, neutralAdjustments } from '../lib/adjustments'
import { loadImageFile, loadImageFromUrl } from '../lib/image'
import { getPreset } from '../presets'
import {
  DEFAULT_CROP,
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

export const useEditorStore = create<EditorState>()(
  persist(
    (set, get) => ({
      view: 'home',
      image: null,
      loading: false,
      error: null,
      favorites: [],
      recent: [],
      aiConfig: { ...DEFAULT_AI_CONFIG, apiKey: loadSessionKey() },
      ...initialEdits,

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

      clearImage: () => set({ ...initialEdits, image: null, error: null, view: 'home', manual: neutralAdjustments(), crop: { ...DEFAULT_CROP } }),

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
      },

      clearPreset: () => set({ presetId: null, strength: 0 }),

      setStrength: (strength) => set({ strength: Math.min(1, Math.max(0, strength)) }),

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
      },

      resetAdjustments: () => {
        const state = get()
        const preset = getPreset(state.presetId)
        set({ manual: neutralAdjustments(), strength: preset ? preset.recommendedStrength : 0 })
      },

      resetAll: () =>
        set({
          presetId: null,
          strength: 0,
          manual: neutralAdjustments(),
          crop: { ...DEFAULT_CROP },
          showOriginal: false,
        }),

      setCrop: (patch) => {
        const next = { ...get().crop, ...patch }
        if (patch.zoom !== undefined) next.zoom = Math.min(4, Math.max(1, patch.zoom))
        if (patch.offsetX !== undefined) next.offsetX = Math.min(1, Math.max(-1, patch.offsetX))
        if (patch.offsetY !== undefined) next.offsetY = Math.min(1, Math.max(-1, patch.offsetY))
        set({ crop: next })
      },

      setAspect: (aspect) =>
        set({
          crop: { ...get().crop, aspect, offsetX: 0, offsetY: 0 },
        }),

      resetCrop: () => set({ crop: { ...DEFAULT_CROP } }),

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
    }),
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
