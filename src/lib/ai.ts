import { PHOTO_TYPES, VIBES } from './recommendations'
import type { PhotoType, Vibe } from '../types'

/**
 * Vendor-agnostic AI config: any endpoint that speaks the OpenAI
 * /chat/completions protocol (OpenRouter, OpenAI, Ollama /v1, vLLM, LiteLLM,
 * a self-hosted proxy, etc.).
 */
export interface AiConfig {
  baseUrl: string
  apiKey: string
  model: string
}

export const DEFAULT_AI_CONFIG: AiConfig = {
  baseUrl: 'https://openrouter.ai/api/v1',
  apiKey: '',
  model: '',
}

export interface AiSuggestion {
  photoType: PhotoType
  vibe: Vibe
  note: string
}

const VALID_PHOTO_TYPES = new Set<string>(PHOTO_TYPES.map((item) => item.id))
const VALID_VIBES = new Set<string>(VIBES.map((item) => item.id))

const PROMPT = `You are the taste guide for Softlight, a photo preset app for people who want a beautiful Instagram or Pinterest feed without learning color grading.

Look at the attached photo and classify it for our local recommendation engine. Pick:
- photoType: one of "any", "portrait", "food", "travel", "landscape", "indoor", "night"
- vibe: one of "clean", "warm", "film", "moody", "pastel", "bw", "vivid"

Return ONLY JSON in this exact shape, with no markdown:
{"photoType":"portrait","vibe":"warm","note":"one short, friendly sentence about the photo's light and mood"}

Rules:
- Use only the values listed above.
- The note must be under 24 words and should not mention AI.`

/** Migrates older persisted configs (including the old Gemini-only shape) safely. */
export function normalizeAiConfig(value: unknown): AiConfig {
  if (!value || typeof value !== 'object') return { ...DEFAULT_AI_CONFIG }
  const record = value as Record<string, unknown>
  const rawBaseUrl = typeof record.baseUrl === 'string' ? record.baseUrl : typeof record.endpoint === 'string' ? record.endpoint : ''
  const baseUrl = rawBaseUrl.trim() || DEFAULT_AI_CONFIG.baseUrl
  const apiKey = typeof record.apiKey === 'string' ? record.apiKey : typeof record.key === 'string' ? record.key : ''
  const model = typeof record.model === 'string' ? record.model : ''
  return { baseUrl, apiKey, model }
}

export function isAiConfigured(config: AiConfig): boolean {
  return Boolean(config.baseUrl.trim() && config.model.trim())
}

/** Normalizes a base URL or a full /chat/completions URL into one endpoint. */
export function resolveChatCompletionsUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '')
  if (!trimmed) return ''
  if (/\/chat\/completions$/i.test(trimmed)) return trimmed
  return `${trimmed}/chat/completions`
}

function extractJson(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim()
  try {
    return JSON.parse(trimmed)
  } catch {
    const start = trimmed.indexOf('{')
    const end = trimmed.lastIndexOf('}')
    if (start === -1 || end <= start) throw new Error('The AI response was not valid JSON.')
    return JSON.parse(trimmed.slice(start, end + 1))
  }
}

/** Validates and narrows the model's JSON before it can touch app state. */
export function parseAiSuggestion(raw: unknown): AiSuggestion {
  if (!raw || typeof raw !== 'object') throw new Error('The AI response was empty.')
  const record = raw as Record<string, unknown>
  const photoType = typeof record.photoType === 'string' ? record.photoType : ''
  const vibe = typeof record.vibe === 'string' ? record.vibe : ''
  if (!VALID_PHOTO_TYPES.has(photoType) || !VALID_VIBES.has(vibe)) {
    throw new Error('The AI returned a photo type or vibe outside our list.')
  }
  const note = typeof record.note === 'string' ? record.note.trim().slice(0, 180) : ''
  return { photoType: photoType as PhotoType, vibe: vibe as Vibe, note }
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as {
      error?: { message?: string } | string
      message?: string
      detail?: string
    }
    if (typeof data.error === 'string') return data.error
    if (data.error && typeof data.error === 'object' && data.error.message) return data.error.message
    if (data.message) return data.message
    if (data.detail) return data.detail
  } catch {
    // Ignore parsing failures and use the status text.
  }
  return response.statusText || `Request failed with ${response.status}`
}

function readAssistantText(content: unknown): string {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content
    .map((part) => {
      if (typeof part === 'string') return part
      if (part && typeof part === 'object' && 'text' in part && typeof part.text === 'string') return part.text
      return ''
    })
    .join('')
}

export async function suggest(
  imageDataUrl: string,
  config: AiConfig,
  signal?: AbortSignal,
): Promise<AiSuggestion> {
  const endpoint = resolveChatCompletionsUrl(config.baseUrl)
  if (!endpoint) throw new Error('Add an OpenAI-compatible endpoint URL first, or leave AI off.')
  const model = config.model.trim()
  if (!model) throw new Error('Add a vision-capable model name first, or leave AI off.')

  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  const key = config.apiKey.trim()
  if (key) headers.Authorization = `Bearer ${key}`

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: PROMPT },
            { type: 'image_url', image_url: { url: imageDataUrl } },
          ],
        },
      ],
      temperature: 0.3,
    }),
    signal,
  })

  if (!response.ok) throw new Error(await readErrorMessage(response))
  const data = (await response.json()) as {
    choices?: { message?: { content?: unknown } }[]
  }
  const text = readAssistantText(data.choices?.[0]?.message?.content)
  if (!text) throw new Error('The AI returned an empty response.')
  return parseAiSuggestion(extractJson(text))
}
