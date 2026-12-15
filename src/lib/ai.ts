import { PHOTO_TYPES, VIBES } from './recommendations'
import type { PhotoType, Vibe } from '../types'

export interface AiConfig {
  geminiKey: string
  geminiModel: string
}

export const DEFAULT_AI_CONFIG: AiConfig = {
  geminiKey: '',
  geminiModel: 'gemini-2.5-flash',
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
    const data = (await response.json()) as { error?: { message?: string } | string; message?: string }
    if (typeof data.error === 'string') return data.error
    if (data.error && typeof data.error === 'object' && data.error.message) return data.error.message
    if (data.message) return data.message
  } catch {
    // Ignore parsing failures and use the status text.
  }
  return response.statusText || `Request failed with ${response.status}`
}

export async function suggest(
  imageDataUrl: string,
  config: AiConfig,
  signal?: AbortSignal,
): Promise<AiSuggestion> {
  const key = config.geminiKey.trim()
  if (!key) throw new Error('Add a free Gemini API key first, or leave AI off.')
  const model = config.geminiModel.trim() || DEFAULT_AI_CONFIG.geminiModel
  const base64 = imageDataUrl.split(',')[1]
  if (!base64) throw new Error('Could not prepare the image for AI analysis.')

  // The key goes in a header, never the URL, so it does not leak into logs/history.
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': key,
      },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: PROMPT }, { inline_data: { mime_type: 'image/jpeg', data: base64 } }],
          },
        ],
        generationConfig: { temperature: 0.3, responseMimeType: 'application/json' },
      }),
      signal,
    },
  )

  if (!response.ok) throw new Error(await readErrorMessage(response))
  const data = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[]
  }
  const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('') ?? ''
  if (!text) throw new Error('The AI returned an empty response.')
  return parseAiSuggestion(extractJson(text))
}
