import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { executeTool, runAgent, searchPresets } from '../../src/lib/ai-agent'
import { effectiveForPreset } from '../../src/lib/adjustments'
import { getPreset } from '../../src/presets'
import { useEditorStore } from '../../src/store/editor-store'

const ui = { openExport: vi.fn() }

beforeEach(() => {
  useEditorStore.getState().resetAll()
  ui.openExport.mockClear()
})
afterEach(() => vi.unstubAllGlobals())

describe('agent tools', () => {
  it('searches and applies a real preset, rejects fake ids', () => {
    const found = searchPresets({ vibe: 'warm' })
    expect(found.length).toBeGreaterThan(0)
    expect(found.every((preset) => preset.vibe === 'warm')).toBe(true)

    expect(executeTool('apply_preset', { preset_id: 'nope' }, ui).ok).toBe(false)
    expect(useEditorStore.getState().presetId).toBeNull()

    const result = executeTool('apply_preset', { preset_id: found[0].id }, ui)
    expect(result.ok).toBe(true)
    expect(useEditorStore.getState().presetId).toBe(found[0].id)
  })

  it('sets strength only when a preset exists and clamps it', () => {
    expect(executeTool('set_preset_strength', { strength: 0.5 }, ui).ok).toBe(false)
    executeTool('apply_preset', { preset_id: searchPresets({})[0].id }, ui)
    executeTool('set_preset_strength', { strength: 5 }, ui)
    expect(useEditorStore.getState().strength).toBe(1)
  })

  it('adjusts sliders to absolute and relative effective values, clamped to range', () => {
    executeTool('adjust_settings', { exposure: 0.4, contrast: 9 }, ui)
    let state = useEditorStore.getState()
    let effective = effectiveForPreset(getPreset(state.presetId), state.strength, state.manual)
    expect(effective.exposure).toBeCloseTo(0.4)
    expect(effective.contrast).toBe(1)

    executeTool('adjust_settings', { exposure: 0.1, relative: true }, ui)
    state = useEditorStore.getState()
    effective = effectiveForPreset(getPreset(state.presetId), state.strength, state.manual)
    expect(effective.exposure).toBeCloseTo(0.5)
    expect(executeTool('adjust_settings', { bogus: 1 }, ui).ok).toBe(false)
  })

  it('updates the crop and validates inputs', () => {
    const result = executeTool('set_crop', { aspect: '4:5', zoom: 2, rotation: 90 }, ui)
    expect(result.ok).toBe(true)
    expect(useEditorStore.getState().crop).toMatchObject({ aspect: '4:5', zoom: 2, rotation: 90 })
    expect(executeTool('set_crop', { aspect: '3:7' }, ui).ok).toBe(false)
    expect(executeTool('set_crop', { rotation: 45 }, ui).ok).toBe(false)
  })

  it('resets, removes presets, opens export and survives unknown tools', () => {
    executeTool('apply_preset', { preset_id: searchPresets({})[0].id }, ui)
    executeTool('remove_preset', {}, ui)
    expect(useEditorStore.getState().presetId).toBeNull()
    executeTool('set_crop', { zoom: 3 }, ui)
    executeTool('reset_edits', {}, ui)
    expect(useEditorStore.getState().crop.zoom).toBe(1)
    executeTool('open_export', {}, ui)
    expect(ui.openExport).toHaveBeenCalledOnce()
    expect(executeTool('rm_rf', {}, ui).ok).toBe(false)
  })
})

describe('agent loop', () => {
  const config = { mode: 'custom' as const, baseUrl: 'https://x.test/v1', apiKey: '', model: 'm' }
  const reply = (message: unknown) =>
    new Response(JSON.stringify({ choices: [{ message }] }), { status: 200, headers: { 'Content-Type': 'application/json' } })

  it('executes tool calls then returns the final text, feeding results back', async () => {
    const presetId = searchPresets({})[0].id
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        reply({
          content: null,
          tool_calls: [
            { id: 'a', type: 'function', function: { name: 'apply_preset', arguments: JSON.stringify({ preset_id: presetId }) } },
            { id: 'b', type: 'function', function: { name: 'adjust_settings', arguments: '{not json' } },
          ],
        }),
      )
      .mockResolvedValueOnce(reply({ content: 'Applied it.' }))
    vi.stubGlobal('fetch', fetchMock)

    const seen: string[] = []
    const text = await runAgent({
      config, history: [], prompt: 'warm please', imageDataUrl: 'data:image/jpeg;base64,abc', ui,
      onToolResult: (name, result) => seen.push(`${name}:${result.ok}`),
    })
    expect(text).toBe('Applied it.')
    expect(seen).toEqual(['apply_preset:true', 'adjust_settings:false'])
    expect(useEditorStore.getState().presetId).toBe(presetId)

    const second = JSON.parse(String((fetchMock.mock.calls[1] as [string, RequestInit])[1].body)) as { messages: { role: string }[] }
    expect(second.messages.filter((message) => message.role === 'tool')).toHaveLength(2)
    const first = JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body)) as { tools: unknown[] }
    expect(first.tools.length).toBeGreaterThan(5)
  })

  it('stops after the step limit instead of looping forever', async () => {
    const loop = { content: null, tool_calls: [{ id: 'x', type: 'function', function: { name: 'remove_preset', arguments: '{}' } }] }
    const fetchMock = vi.fn().mockImplementation(async () => reply(loop))
    vi.stubGlobal('fetch', fetchMock)
    const text = await runAgent({ config, history: [], prompt: 'go', imageDataUrl: 'd', ui })
    expect(fetchMock).toHaveBeenCalledTimes(6)
    expect(text).toMatch(/step limit/)
  })

  it('platform mode posts to the server proxy and never sends a key or model', async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply({ content: 'hi' }))
    vi.stubGlobal('fetch', fetchMock)
    await runAgent({ config: { ...config, mode: 'platform', apiKey: 'sk-secret' }, history: [], prompt: 'hi', imageDataUrl: 'd', ui })
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/\/api\/ai\/chat$/)
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined()
    expect(JSON.parse(String(init.body)).model).toBeUndefined()
  })

  it('sends both images, the matcher notes and the reference rules when a reference is attached', async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply({ content: 'Already close.' }))
    vi.stubGlobal('fetch', fetchMock)
    await runAgent({
      config, history: [], prompt: 'match it', imageDataUrl: 'data:image/jpeg;base64,PHOTO', ui,
      reference: { dataUrl: 'data:image/jpeg;base64,REF', notes: 'On-device match already applied: closest preset "Dream".' },
    })
    const body = JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body)) as {
      messages: { role: string; content: string | { type: string; text?: string; image_url?: { url: string } }[] }[]
    }
    expect(String(body.messages[0].content)).toMatch(/Reference matching/)
    const parts = body.messages[1].content as { type: string; text?: string; image_url?: { url: string } }[]
    expect(parts.filter((part) => part.type === 'image_url').map((part) => part.image_url?.url)).toEqual([
      'data:image/jpeg;base64,PHOTO',
      'data:image/jpeg;base64,REF',
    ])
    expect(parts[0].text).toMatch(/closest preset "Dream"/)
  })

  it('does not mention references when none is attached', async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply({ content: 'ok' }))
    vi.stubGlobal('fetch', fetchMock)
    await runAgent({ config, history: [], prompt: 'hi', imageDataUrl: 'd', ui })
    const body = JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body)) as { messages: { content: string }[] }
    expect(body.messages[0].content).not.toMatch(/Reference matching/)
  })
})
