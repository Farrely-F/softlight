import { describe, expect, it } from 'vitest'
import { neutralAdjustments } from '../../src/lib/adjustments'
import { COALESCE_MS, MAX_HISTORY, createTimeline, recordEdit, restoreEntry, type EditSnapshot } from '../../src/lib/history'
import { DEFAULT_CROP } from '../../src/types'
import { useEditorStore } from '../../src/store/editor-store'

const snap = (over: Partial<EditSnapshot> = {}): EditSnapshot => ({
  presetId: null,
  strength: 0,
  manual: neutralAdjustments(),
  crop: { ...DEFAULT_CROP },
  ...over,
})

describe('edit timeline', () => {
  it('starts with the original and records distinct edits with timestamps', () => {
    let t = createTimeline(snap(), 1000)
    t = recordEdit(t, snap({ presetId: 'a', strength: 0.8 }), 'Applied A', undefined, 2000)
    t = recordEdit(t, snap({ presetId: 'b', strength: 0.5 }), 'Applied B', undefined, 3000)
    expect(t.entries.map((entry) => [entry.label, entry.at])).toEqual([['Opened photo', 1000], ['Applied A', 2000], ['Applied B', 3000]])
    expect(t.currentId).toBe(t.entries[2].id)
  })

  it('drops no-op edits', () => {
    const t = createTimeline(snap(), 0)
    expect(recordEdit(t, snap(), 'nothing', undefined, 5)).toBe(t)
  })

  it('folds a slider drag into one entry but not across a pause or a different control', () => {
    let t = createTimeline(snap(), 0)
    const withExposure = (value: number) => snap({ manual: { ...neutralAdjustments(), exposure: value } })
    t = recordEdit(t, withExposure(0.1), 'Adjusted Exposure', 'adj:exposure', 100)
    t = recordEdit(t, withExposure(0.2), 'Adjusted Exposure', 'adj:exposure', 200)
    t = recordEdit(t, withExposure(0.3), 'Adjusted Exposure', 'adj:exposure', 300)
    expect(t.entries).toHaveLength(2)
    expect(t.entries[1].snapshot.manual.exposure).toBe(0.3)
    t = recordEdit(t, withExposure(0.4), 'Adjusted Exposure', 'adj:exposure', 300 + COALESCE_MS + 1)
    expect(t.entries).toHaveLength(3)
    t = recordEdit(t, snap({ manual: { ...neutralAdjustments(), contrast: 0.2 } }), 'Adjusted Contrast', 'adj:contrast', 300 + COALESCE_MS + 2)
    expect(t.entries).toHaveLength(4)
  })

  it('restores non-destructively and never loses later entries', () => {
    let t = createTimeline(snap(), 0)
    t = recordEdit(t, snap({ presetId: 'a', strength: 1 }), 'Applied A', undefined, 10)
    t = recordEdit(t, snap({ presetId: 'b', strength: 1 }), 'Applied B', undefined, 20)
    const result = restoreEntry(t, t.entries[1].id, 30)!
    expect(result.snapshot.presetId).toBe('a')
    expect(result.timeline.entries.map((entry) => entry.label)).toEqual(['Opened photo', 'Applied A', 'Applied B', 'Restored “Applied A”'])
    expect(restoreEntry(t, 999)).toBeNull()
  })

  it('caps length but always keeps the original', () => {
    let t = createTimeline(snap(), 0)
    for (let i = 1; i <= MAX_HISTORY + 20; i += 1) t = recordEdit(t, snap({ strength: i / 1000 }), `Edit ${i}`, undefined, i)
    expect(t.entries).toHaveLength(MAX_HISTORY)
    expect(t.entries[0].label).toBe('Opened photo')
    expect(t.entries.at(-1)?.label).toBe(`Edit ${MAX_HISTORY + 20}`)
  })
})

describe('store integration', () => {
  it('records real operations (including agent tool paths) and reverts to a point in time', () => {
    const store = useEditorStore
    store.setState({ ...store.getState(), presetId: null, strength: 0 })
    store.getState().clearImage()
    store.getState().applyPreset('clean-fresh-air')
    store.getState().setEffectiveValue('exposure', 0.5)
    store.getState().setAspect('4:5')
    const labels = store.getState().history.map((entry) => entry.label)
    expect(labels).toEqual(['Opened photo', 'Applied Fresh Air', 'Adjusted Exposure', 'Crop 4:5'])

    const applied = store.getState().history[1]
    store.getState().restoreHistory(applied.id)
    const state = store.getState()
    expect(state.presetId).toBe('clean-fresh-air')
    expect(state.crop.aspect).toBe('original')
    expect(state.manual.exposure).toBe(0)
    expect(state.history.at(-1)?.label).toBe('Restored “Applied Fresh Air”')
    expect(state.historyCurrentId).toBe(state.history.at(-1)?.id)
  })
})
