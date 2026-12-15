import { describe, expect, it } from 'vitest'
import { MAX_EXPORT_PIXELS, computeExportScale } from '../../src/lib/export'
import { getCropGeometry } from '../../src/lib/imaging/geometry'
import { DEFAULT_CROP } from '../../src/types'

describe('export sizing', () => {
  it('keeps a 48MP iPhone photo under the iOS canvas pixel cap', () => {
    const scale = computeExportScale(8064, 6048, DEFAULT_CROP)
    expect(scale).toBeLessThan(1)
    const geometry = getCropGeometry(8064, 6048, DEFAULT_CROP)
    expect(geometry.cropWidthPx * geometry.cropHeightPx * scale * scale).toBeLessThanOrEqual(MAX_EXPORT_PIXELS + 100)
  })

  it('respects the GPU max texture size for very wide images', () => {
    const scale = computeExportScale(20000, 2000, DEFAULT_CROP, MAX_EXPORT_PIXELS, 16384)
    expect(scale).toBeLessThanOrEqual(16384 / 20000)
  })

  it('leaves small photos untouched', () => {
    expect(computeExportScale(1600, 1200, DEFAULT_CROP)).toBe(1)
  })
})
