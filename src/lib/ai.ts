import { PHOTO_TYPES, VIBES } from './recommendations'
import type { PhotoType, Vibe } from '../types'

/**
 * Vendor-agnostic AI config: any endpoint that speaks the OpenAI
 * /chat/completions protocol (OpenRouter, OpenAI, Ollama /v1, vLLM, LiteLLM,
 * a self-hosted proxy, etc.).
 */
export type AiMode = 'platform' | 'custom'

export interface AiConfig {
  /** 'platform' = server-side env config (no key in the browser); 'custom' = bring your own endpoint/key. */
  mode: AiMode
  baseUrl: string
  apiKey: string
  model: string
}

export const DEFAULT_AI_CONFIG: AiConfig = {
  mode: 'custom',
  baseUrl: 'https://openrouter.ai/api/v1',
  apiKey: '',
  model: '',
}

export interface PlatformStatus {
  enabled: boolean
  model?: string
}

export interface ToolCall {
  id: string
  type: 'function'
  function: { name: string; arguments: string }
}

export type ChatContentPart = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }

export type ChatMessage =
  | { role: 'system'; content: string }
  | { role: 'user'; content: string | ChatContentPart[] }
  | { role: 'assistant'; content: string | null; tool_calls?: ToolCall[] }
  | { role: 'tool'; tool_call_id: string; content: string }

export interface ToolDefinition {
  type: 'function'
  function: { name: string; description: string; parameters: Record<string, unknown> }
}

export interface AssistantReply {
  content: string
  toolCalls: ToolCall[]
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
  const mode: AiMode = record.mode === 'platform' ? 'platform' : 'custom'
  return { mode, baseUrl, apiKey, model }
}

/** Platform mode is "configured" once the server reports it; the caller checks status separately. */
export function isAiConfigured(config: AiConfig): boolean {
  if (config.mode === 'platform') return true
  return Boolean(config.baseUrl.trim() && config.model.trim())
}

function platformUrl(path: string): string {
  const base = (import.meta.env?.BASE_URL as string | undefined) ?? '/'
  return `${base.endsWith('/') ? base : `${base}/`}api/ai/${path}`
}

/** Asks the optional Softlight server whether platform AI is enabled. Never throws. */
export async function fetchPlatformStatus(signal?: AbortSignal): Promise<PlatformStatus> {
  try {
    const response = await fetch(platformUrl('status'), { signal, headers: { Accept: 'application/json' } })
    if (!response.ok) return { enabled: false }
    if (!(response.headers.get('content-type') ?? '').includes('json')) return { enabled: false }
    const data = (await response.json()) as { enabled?: unknown; model?: unknown }
    return { enabled: data.enabled === true, model: typeof data.model === 'string' ? data.model : undefined }
  } catch {
    return { enabled: false }
  }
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

/**
 * One chat-completions round trip. Platform mode goes through the same-origin
 * server proxy (which owns model + key); custom mode calls the configured endpoint directly.
 */
export async function chatCompletion(
  config: AiConfig,
  messages: ChatMessage[],
  options: { tools?: ToolDefinition[]; temperature?: number; signal?: AbortSignal } = {},
): Promise<AssistantReply> {
  const payload: Record<string, unknown> = { messages, temperature: options.temperature ?? 0.3 }
  if (options.tools?.length) {
    payload.tools = options.tools
    payload.tool_choice = 'auto'
  }

  let url: string
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (config.mode === 'platform') {
    url = platformUrl('chat')
  } else {
    url = resolveChatCompletionsUrl(config.baseUrl)
    if (!url) throw new Error('Add an OpenAI-compatible endpoint URL first, or leave AI off.')
    const model = config.model.trim()
    if (!model) throw new Error('Add a model name first, or leave AI off.')
    payload.model = model
    const key = config.apiKey.trim()
    if (key) headers.Authorization = `Bearer ${key}`
  }

  const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(payload), signal: options.signal })
  if (!response.ok) throw new Error(await readErrorMessage(response))
  const data = (await response.json()) as {
    choices?: { message?: { content?: unknown; tool_calls?: unknown } }[]
  }
  const message = data.choices?.[0]?.message
  const toolCalls = Array.isArray(message?.tool_calls)
    ? (message.tool_calls as ToolCall[]).filter(
        (call) => call && typeof call.id === 'string' && typeof call.function?.name === 'string',
      )
    : []
  return { content: readAssistantText(message?.content), toolCalls }
}

export async function suggest(
  imageDataUrl: string,
  config: AiConfig,
  signal?: AbortSignal,
): Promise<AiSuggestion> {
  const reply = await chatCompletion(
    config,
    [
      {
        role: 'user',
        content: [
          { type: 'text', text: PROMPT },
          { type: 'image_url', image_url: { url: imageDataUrl } },
        ],
      },
    ],
    { signal },
  )
  if (!reply.content) throw new Error('The AI returned an empty response.')
  return parseAiSuggestion(extractJson(reply.content))
}
