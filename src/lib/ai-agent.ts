import { ADJUSTMENT_KEYS, type AdjustmentKey, type AspectRatio, type Preset } from '../types'
import { ADJUSTMENT_META, effectiveForPreset } from './adjustments'
import { chatCompletion, type AiConfig, type ChatMessage, type ToolDefinition } from './ai'
import { FAMILIES, PRESETS, getPreset } from '../presets'
import { useEditorStore } from '../store/editor-store'

export const MAX_AGENT_STEPS = 6
const ASPECTS: AspectRatio[] = ['original', '1:1', '4:5', '9:16', '2:3']
const VIBE_IDS = ['clean', 'warm', 'film', 'moody', 'pastel', 'bw', 'vivid']
const PHOTO_TYPE_IDS = ['any', 'portrait', 'food', 'travel', 'landscape', 'indoor', 'night']

export interface AgentUi {
  openExport: () => void
}

export interface ToolResult {
  ok: boolean
  message: string
  /** Short label for the chat chip. */
  label: string
}

const adjustmentProps = Object.fromEntries(
  ADJUSTMENT_KEYS.map((key) => {
    const meta = ADJUSTMENT_META[key]
    return [key, { type: 'number', description: `${meta.label}: ${meta.hint} Range ${meta.min} to ${meta.max}.` }]
  }),
)

export const AGENT_TOOLS: ToolDefinition[] = [
  {
    type: 'function',
    function: {
      name: 'search_presets',
      description: 'Find presets from the 120-preset library. Use this before apply_preset unless you already know an exact id.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Free text such as "golden hour", "moody", "pastel".' },
          family: { type: 'string', enum: FAMILIES.map((family) => family.id) },
          vibe: { type: 'string', enum: VIBE_IDS },
          photo_type: { type: 'string', enum: PHOTO_TYPE_IDS },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'apply_preset',
      description: 'Apply one preset by id. Resets manual slider tweaks and sets the preset to its recommended strength.',
      parameters: {
        type: 'object',
        properties: { preset_id: { type: 'string' } },
        required: ['preset_id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'set_preset_strength',
      description: 'Set how strongly the current preset applies, 0 (off) to 1 (full).',
      parameters: {
        type: 'object',
        properties: { strength: { type: 'number', minimum: 0, maximum: 1 } },
        required: ['strength'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'adjust_settings',
      description:
        'Change fine-tune sliders. Values are the final slider values the user sees (preset + tweaks). Set relative=true to add the numbers to the current values instead.',
      parameters: {
        type: 'object',
        properties: {
          ...adjustmentProps,
          relative: { type: 'boolean', description: 'Add to current values instead of replacing them.' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'set_crop',
      description: 'Crop, zoom, rotate or flip the photo. Offsets move the crop window within -1..1.',
      parameters: {
        type: 'object',
        properties: {
          aspect: { type: 'string', enum: ASPECTS },
          zoom: { type: 'number', minimum: 1, maximum: 4 },
          offset_x: { type: 'number', minimum: -1, maximum: 1 },
          offset_y: { type: 'number', minimum: -1, maximum: 1 },
          rotation: { type: 'number', enum: [0, 90, 180, 270] },
          flip_x: { type: 'boolean' },
          flip_y: { type: 'boolean' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'remove_preset',
      description: 'Remove the current preset but keep the framing.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'reset_adjustments',
      description: 'Undo manual slider tweaks and return the preset to its recommended strength.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'reset_edits',
      description: 'Reset everything: preset, sliders and crop.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'open_export',
      description: 'Open the export sheet so the user can save the photo. Only when the user asks to export or save.',
      parameters: { type: 'object', properties: {} },
    },
  },
]

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function round(value: number): number {
  return Math.round(value * 100) / 100
}

export function describeEditorState(): string {
  const state = useEditorStore.getState()
  const preset = getPreset(state.presetId)
  const effective = effectiveForPreset(preset, state.strength, state.manual)
  const values = ADJUSTMENT_KEYS.map((key) => `${key} ${round(effective[key])}`).join(', ')
  const { crop } = state
  return [
    `preset: ${preset ? `${preset.id} ("${preset.name}", ${preset.vibe}) at strength ${round(state.strength)}` : 'none'}`,
    `sliders: ${values}`,
    `crop: aspect ${crop.aspect}, zoom ${round(crop.zoom)}, offset ${round(crop.offsetX)}/${round(crop.offsetY)}, rotation ${crop.rotation}, flipX ${crop.flipX}, flipY ${crop.flipY}`,
  ].join('\n')
}

function summarizePreset(preset: Preset) {
  return {
    id: preset.id,
    name: preset.name,
    family: preset.family,
    vibe: preset.vibe,
    best_for: preset.tags.join(','),
    note: preset.note,
  }
}

export function searchPresets(args: Record<string, unknown>): Preset[] {
  const query = typeof args.query === 'string' ? args.query.toLowerCase().split(/\s+/).filter(Boolean) : []
  const family = typeof args.family === 'string' ? args.family : null
  const vibe = typeof args.vibe === 'string' ? args.vibe : null
  const photoType = typeof args.photo_type === 'string' && args.photo_type !== 'any' ? args.photo_type : null
  const scored = PRESETS.map((preset) => {
    if (family && preset.family !== family) return null
    if (vibe && preset.vibe !== vibe) return null
    if (photoType && !preset.tags.includes(photoType as never)) return null
    const haystack = `${preset.id} ${preset.name} ${preset.familyName} ${preset.vibe} ${preset.tags.join(' ')} ${preset.description}`.toLowerCase()
    const hits = query.filter((word) => haystack.includes(word)).length
    if (query.length && hits === 0) return null
    return { preset, score: hits + (preset.featured ? 0.5 : 0) }
  }).filter((item): item is { preset: Preset; score: number } => item !== null)
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 12)
    .map((item) => item.preset)
}

/** Executes one tool call against the real editor store. Never throws. */
export function executeTool(name: string, rawArgs: unknown, ui: AgentUi): ToolResult {
  const store = useEditorStore.getState()
  const args = rawArgs && typeof rawArgs === 'object' ? (rawArgs as Record<string, unknown>) : {}

  switch (name) {
    case 'search_presets': {
      const found = searchPresets(args)
      return {
        ok: true,
        label: `Searched presets (${found.length})`,
        message: found.length ? JSON.stringify(found.map(summarizePreset)) : 'No presets matched. Loosen the filters.',
      }
    }
    case 'apply_preset': {
      const id = typeof args.preset_id === 'string' ? args.preset_id : ''
      const preset = getPreset(id)
      if (!preset) return { ok: false, label: 'Preset not found', message: `Unknown preset_id "${id}". Use search_presets to find real ids.` }
      store.applyPreset(id)
      return { ok: true, label: `Applied ${preset.name}`, message: `Applied "${preset.name}" at strength ${preset.recommendedStrength}.` }
    }
    case 'set_preset_strength': {
      const strength = asNumber(args.strength)
      if (strength === null) return { ok: false, label: 'Invalid strength', message: 'strength must be a number from 0 to 1.' }
      if (!store.presetId) return { ok: false, label: 'No preset', message: 'No preset is applied. Call apply_preset first.' }
      store.setStrength(strength)
      return { ok: true, label: `Strength ${Math.round(Math.min(1, Math.max(0, strength)) * 100)}%`, message: `Strength set to ${round(useEditorStore.getState().strength)}.` }
    }
    case 'adjust_settings': {
      const relative = args.relative === true
      const preset = getPreset(store.presetId)
      const current = effectiveForPreset(preset, store.strength, store.manual)
      const changed: string[] = []
      for (const key of ADJUSTMENT_KEYS as readonly AdjustmentKey[]) {
        const value = asNumber(args[key])
        if (value === null) continue
        store.setEffectiveValue(key, relative ? current[key] + value : value)
        changed.push(key)
      }
      if (!changed.length) return { ok: false, label: 'No changes', message: 'No valid slider values were given.' }
      return { ok: true, label: `Adjusted ${changed.join(', ')}`, message: `Adjusted ${changed.join(', ')}.\n${describeEditorState()}` }
    }
    case 'set_crop': {
      const patch: Parameters<typeof store.setCrop>[0] = {}
      const changed: string[] = []
      if (typeof args.aspect === 'string') {
        if (!ASPECTS.includes(args.aspect as AspectRatio)) return { ok: false, label: 'Invalid crop', message: `aspect must be one of ${ASPECTS.join(', ')}.` }
        store.setAspect(args.aspect as AspectRatio)
        changed.push('aspect')
      }
      const zoom = asNumber(args.zoom)
      if (zoom !== null) { patch.zoom = zoom; changed.push('zoom') }
      const offsetX = asNumber(args.offset_x)
      if (offsetX !== null) { patch.offsetX = offsetX; changed.push('offset') }
      const offsetY = asNumber(args.offset_y)
      if (offsetY !== null) { patch.offsetY = offsetY; changed.push('offset') }
      const rotation = asNumber(args.rotation)
      if (rotation !== null) {
        if (![0, 90, 180, 270].includes(rotation)) return { ok: false, label: 'Invalid crop', message: 'rotation must be 0, 90, 180 or 270.' }
        patch.rotation = rotation as 0 | 90 | 180 | 270
        changed.push('rotation')
      }
      if (typeof args.flip_x === 'boolean') { patch.flipX = args.flip_x; changed.push('flip') }
      if (typeof args.flip_y === 'boolean') { patch.flipY = args.flip_y; changed.push('flip') }
      if (Object.keys(patch).length) store.setCrop(patch)
      if (!changed.length) return { ok: false, label: 'No changes', message: 'No valid crop values were given.' }
      return { ok: true, label: `Crop: ${[...new Set(changed)].join(', ')}`, message: `Crop updated.\n${describeEditorState()}` }
    }
    case 'remove_preset':
      store.clearPreset()
      return { ok: true, label: 'Removed preset', message: 'Preset removed.' }
    case 'reset_adjustments':
      store.resetAdjustments()
      return { ok: true, label: 'Reset sliders', message: 'Sliders reset.' }
    case 'reset_edits':
      store.resetAll()
      return { ok: true, label: 'Reset all edits', message: 'All edits reset.' }
    case 'open_export':
      ui.openExport()
      return { ok: true, label: 'Opened export', message: 'Export sheet opened for the user.' }
    default:
      return { ok: false, label: 'Unknown tool', message: `There is no tool named "${name}".` }
  }
}

export function buildSystemPrompt(withReference = false): string {
  const families = FAMILIES.map((family) => `- ${family.id}: ${family.name} — ${family.blurb}`).join('\n')
  const sliders = ADJUSTMENT_KEYS.map((key) => `${key} (${ADJUSTMENT_META[key].min} to ${ADJUSTMENT_META[key].max})`).join(', ')
  return `You are the Softlight editing agent. Softlight helps people with no color-grading skills make photos look good for Instagram and Pinterest. You edit the photo the user has open by calling tools.

How to work:
- Look at the attached photo and the current editor state, then make the edit the user asked for with tools. Prefer a preset first, then small slider tweaks.
- Never guess preset ids. Call search_presets, then apply_preset.
- Keep tweaks tasteful: small steps, usually under 0.3 on a -1..1 slider. Do not stack extreme values.
- You cannot see the edited result, only the original photo and the state numbers, so say what you changed and why, not how it looks now.
- Only call open_export if the user asks to export or save.
- Reply in 1-3 short, friendly sentences. No markdown, no lists.
- If the request is unrelated to editing this photo, say so briefly.

Preset families:
${families}

Sliders: ${sliders}. Crop aspects: ${ASPECTS.join(', ')}.${withReference ? REFERENCE_RULES : ''}`
}

const REFERENCE_RULES = `

Reference matching: the user attached a reference photo whose colour grade they want on their own photo. Image 1 is their photo, image 2 is the reference.
- Copy only the grade (white balance, tone curve, contrast, saturation, fade, grain, vignette, mood). Never copy the reference's subject or composition, and never change the crop.
- An on-device matcher has already applied a first pass and its numbers are in the message. If the photo already looks like it was graded the same way, change nothing and say so.
- Otherwise refine with small adjust_settings steps, or swap the preset via search_presets if the mood is clearly different. Add grain or vignette only if the reference visibly has them.`

export interface AgentTurn {
  role: 'user' | 'assistant'
  text: string
}

export interface AgentRunOptions {
  config: AiConfig
  history: AgentTurn[]
  prompt: string
  imageDataUrl: string
  /** Optional look to replicate: image plus measured notes from the on-device matcher. */
  reference?: { dataUrl: string; notes: string }
  ui: AgentUi
  signal?: AbortSignal
  onToolResult?: (name: string, result: ToolResult) => void
}

/** Runs the tool-calling loop and returns the assistant's final text. */
export async function runAgent(options: AgentRunOptions): Promise<string> {
  const { config, history, prompt, imageDataUrl, reference, ui, signal, onToolResult } = options
  const messages: ChatMessage[] = [
    { role: 'system', content: buildSystemPrompt(Boolean(reference)) },
    ...history.slice(-12).map((turn) => ({ role: turn.role, content: turn.text }) as ChatMessage),
    {
      role: 'user',
      content: reference
        ? [
            { type: 'text', text: `Current editor state:\n${describeEditorState()}\n\n${reference.notes}\n\nRequest: ${prompt}\n\nImage 1 is the user's photo:` },
            { type: 'image_url', image_url: { url: imageDataUrl } },
            { type: 'text', text: 'Image 2 is the reference look:' },
            { type: 'image_url', image_url: { url: reference.dataUrl } },
          ]
        : [
            { type: 'text', text: `Current editor state:\n${describeEditorState()}\n\nRequest: ${prompt}` },
            { type: 'image_url', image_url: { url: imageDataUrl } },
          ],
    },
  ]

  for (let step = 0; step < MAX_AGENT_STEPS; step += 1) {
    const reply = await chatCompletion(config, messages, { tools: AGENT_TOOLS, temperature: 0.4, signal })
    if (!reply.toolCalls.length) {
      return reply.content.trim() || 'Done.'
    }
    messages.push({ role: 'assistant', content: reply.content || null, tool_calls: reply.toolCalls })
    for (const call of reply.toolCalls) {
      let parsed: unknown = {}
      let result: ToolResult
      try {
        parsed = call.function.arguments ? JSON.parse(call.function.arguments) : {}
        result = executeTool(call.function.name, parsed, ui)
      } catch {
        result = { ok: false, label: 'Bad tool call', message: 'Tool arguments were not valid JSON.' }
      }
      onToolResult?.(call.function.name, result)
      messages.push({ role: 'tool', tool_call_id: call.id, content: result.message })
    }
  }
  return 'I made the edits above but hit my step limit. Tell me if you want me to keep going.'
}
