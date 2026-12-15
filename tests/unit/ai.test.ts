import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  isAiConfigured,
  normalizeAiConfig,
  parseAiSuggestion,
  resolveChatCompletionsUrl,
  suggest,
} from '../../src/lib/ai'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('AI response validation', () => {
  it('accepts valid photo type and vibe values', () => {
    const parsed = parseAiSuggestion({ photoType: 'portrait', vibe: 'warm', note: '  Soft window light.  ' })
    expect(parsed).toEqual({ photoType: 'portrait', vibe: 'warm', note: 'Soft window light.' })
  })

  it('rejects values outside the known enums', () => {
    expect(() => parseAiSuggestion({ photoType: 'wedding', vibe: 'warm' })).toThrow()
    expect(() => parseAiSuggestion({ photoType: 'portrait', vibe: 'cottagecore' })).toThrow()
    expect(() => parseAiSuggestion({ photoType: 'portrait' })).toThrow()
  })

  it('rejects garbage and empty responses', () => {
    expect(() => parseAiSuggestion(null)).toThrow()
    expect(() => parseAiSuggestion('portrait')).toThrow()
    expect(() => parseAiSuggestion({})).toThrow()
  })

  it('truncates overly long notes', () => {
    const parsed = parseAiSuggestion({ photoType: 'night', vibe: 'moody', note: 'x'.repeat(300) })
    expect(parsed.note).toHaveLength(180)
  })
})

describe('AI endpoint config', () => {
  it('normalizes base URLs and full chat-completions URLs', () => {
    expect(resolveChatCompletionsUrl('https://openrouter.ai/api/v1')).toBe('https://openrouter.ai/api/v1/chat/completions')
    expect(resolveChatCompletionsUrl('https://openrouter.ai/api/v1/')).toBe('https://openrouter.ai/api/v1/chat/completions')
    expect(resolveChatCompletionsUrl('https://example.com/v1/chat/completions')).toBe('https://example.com/v1/chat/completions')
    expect(resolveChatCompletionsUrl('')).toBe('')
  })

  it('migrates legacy configs without crashing', () => {
    const migrated = normalizeAiConfig({ geminiKey: 'old-key', geminiModel: 'gemini-2.5-flash' })
    expect(migrated.baseUrl).toBe('https://openrouter.ai/api/v1')
    expect(migrated.model).toBe('')
    expect(migrated.apiKey).toBe('')
    expect(normalizeAiConfig(null)).toEqual({ mode: 'custom', baseUrl: 'https://openrouter.ai/api/v1', apiKey: '', model: '' })
  })

  it('is configured when an endpoint and model are set (key optional)', () => {
    expect(isAiConfigured({ mode: 'custom', baseUrl: 'http://localhost:11434/v1', apiKey: '', model: 'qwen2.5vl' })).toBe(true)
    expect(isAiConfigured({ mode: 'custom', baseUrl: 'https://openrouter.ai/api/v1', apiKey: 'sk', model: '' })).toBe(false)
  })

  it('calls any OpenAI-compatible chat/completions endpoint with image input', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: '{"photoType":"food","vibe":"vivid","note":"Fresh and bright."}' } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    const result = await suggest('data:image/jpeg;base64,abc', {
      mode: 'custom',
      baseUrl: 'https://openrouter.ai/api/v1',
      apiKey: 'sk-or-test',
      model: 'test/vision-model',
    })

    expect(result).toEqual({ photoType: 'food', vibe: 'vivid', note: 'Fresh and bright.' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://openrouter.ai/api/v1/chat/completions')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer sk-or-test')
    const body = JSON.parse(String(init.body)) as {
      model: string
      messages: { content: { type: string; image_url?: { url: string } }[] }[]
    }
    expect(body.model).toBe('test/vision-model')
    expect(body.messages[0].content[1].image_url?.url).toBe('data:image/jpeg;base64,abc')
  })

  it('does not send an Authorization header when the key is empty (local endpoints)', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: '{"photoType":"portrait","vibe":"warm","note":"Soft."}' } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)
    await suggest('data:image/jpeg;base64,abc', {
      mode: 'custom',
      baseUrl: 'http://localhost:11434/v1',
      apiKey: '',
      model: 'qwen2.5vl',
    })
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined()
  })
})
