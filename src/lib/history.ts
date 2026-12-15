import type { Adjustments, CropState } from '../types'

/** Everything an edit can change. Cheap to copy: a preset id, a few numbers. */
export interface EditSnapshot {
  presetId: string | null
  strength: number
  manual: Adjustments
  crop: CropState
}

export interface HistoryEntry {
  id: number
  /** Epoch ms of the latest change folded into this entry. */
  at: number
  label: string
  snapshot: EditSnapshot
  /** Rapid changes with the same key (a slider drag) fold into one entry. */
  key?: string
}

export const MAX_HISTORY = 100
export const COALESCE_MS = 1200

export function cloneSnapshot(snapshot: EditSnapshot): EditSnapshot {
  return { presetId: snapshot.presetId, strength: snapshot.strength, manual: { ...snapshot.manual }, crop: { ...snapshot.crop } }
}

export function snapshotsEqual(a: EditSnapshot, b: EditSnapshot): boolean {
  if (a.presetId !== b.presetId || Math.abs(a.strength - b.strength) > 1e-6) return false
  for (const key of Object.keys(a.manual) as (keyof Adjustments)[]) {
    if (Math.abs(a.manual[key] - b.manual[key]) > 1e-6) return false
  }
  for (const key of Object.keys(a.crop) as (keyof CropState)[]) {
    const left = a.crop[key]
    const right = b.crop[key]
    if (typeof left === 'number' && typeof right === 'number' ? Math.abs(left - right) > 1e-6 : left !== right) return false
  }
  return true
}

export interface Timeline {
  entries: HistoryEntry[]
  /** The entry the editor currently matches. */
  currentId: number
  nextId: number
}

export function createTimeline(snapshot: EditSnapshot, now = Date.now()): Timeline {
  return { entries: [{ id: 1, at: now, label: 'Opened photo', snapshot: cloneSnapshot(snapshot) }], currentId: 1, nextId: 2 }
}

/**
 * Records a new state. No-ops are dropped; repeated edits with the same key within
 * COALESCE_MS replace the latest entry instead of adding one per pixel of a drag.
 */
export function recordEdit(
  timeline: Timeline,
  snapshot: EditSnapshot,
  label: string,
  key?: string,
  now = Date.now(),
): Timeline {
  const last = timeline.entries[timeline.entries.length - 1]
  if (snapshotsEqual(last.snapshot, snapshot)) return timeline
  if (key && last.key === key && last.id === timeline.currentId && now - last.at <= COALESCE_MS) {
    const merged: HistoryEntry = { ...last, at: now, label, snapshot: cloneSnapshot(snapshot) }
    return { ...timeline, entries: [...timeline.entries.slice(0, -1), merged] }
  }
  const entry: HistoryEntry = { id: timeline.nextId, at: now, label, snapshot: cloneSnapshot(snapshot), key }
  const entries = [...timeline.entries, entry]
  // Keep the first entry (the original) and drop the oldest edits past the cap.
  if (entries.length > MAX_HISTORY) entries.splice(1, entries.length - MAX_HISTORY)
  return { entries, currentId: entry.id, nextId: entry.id + 1 }
}

/** Reverting is non-destructive: it appends a "Restored" entry, so nothing later is lost. */
export function restoreEntry(timeline: Timeline, id: number, now = Date.now()): { timeline: Timeline; snapshot: EditSnapshot } | null {
  const target = timeline.entries.find((entry) => entry.id === id)
  if (!target) return null
  const snapshot = cloneSnapshot(target.snapshot)
  const entry: HistoryEntry = { id: timeline.nextId, at: now, label: `Restored “${target.label}”`, snapshot: cloneSnapshot(snapshot) }
  const entries = [...timeline.entries, entry]
  if (entries.length > MAX_HISTORY) entries.splice(1, entries.length - MAX_HISTORY)
  return { timeline: { entries, currentId: entry.id, nextId: entry.id + 1 }, snapshot }
}
