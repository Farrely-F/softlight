import { describe, expect, it } from 'vitest'
import { getCropGeometry, getPreviewDimensions, parseAspectRatio } from '../../src/lib/imaging/geometry'
import { ADJUSTMENT_KEYS, DEFAULT_CROP } from '../../src/types'
import type { AspectRatio, CropState } from '../../src/types'

const ASPECTS: AspectRatio[] = ['original', '1:1', '4:5', '9:16', '2:3']
const ROTATIONS: CropState['rotation'][] = [0, 90, 180, 270]

describe('crop geometry', () => {
  it('keeps crop windows inside the rotated image for every aspect and rotation', () => {
    for (const aspect of ASPECTS) {
      for (const rotation of ROTATIONS) {
        const geometry = getCropGeometry(1600, 1200, { ...DEFAULT_CROP, aspect, rotation })
        const [x, y] = geometry.cropOrigin
        const [w, h] = geometry.cropSize
        expect(x).toBeGreaterThanOrEqual(0)
        expect(y).toBeGreaterThanOrEqual(0)
        expect(x + w).toBeLessThanOrEqual(1.000001)
        expect(y + h).toBeLessThanOrEqual(1.000001)
        expect(w).toBeGreaterThan(0)
        expect(h).toBeGreaterThan(0)
        expect(geometry.cropWidthPx).toBeGreaterThan(0)
        expect(geometry.cropHeightPx).toBeGreaterThan(0)

        const target = parseAspectRatio(aspect, geometry.rotatedWidth, geometry.rotatedHeight)
        expect(geometry.cropWidthPx / geometry.cropHeightPx).toBeCloseTo(target, 2)
      }
    }
  })

  it('makes a 9:16 crop from a landscape source by narrowing width', () => {
    const geometry = getCropGeometry(1600, 1200, { ...DEFAULT_CROP, aspect: '9:16' })
    expect(geometry.cropSize[1]).toBe(1)
    expect(geometry.cropSize[0]).toBeLessThan(1)
    expect(geometry.cropSize[0]).toBeCloseTo((9 / 16) * 1200 / 1600, 5)
  })

  it('halves the crop dimensions when zoom doubles', () => {
    const base = getCropGeometry(1600, 1200, { ...DEFAULT_CROP, aspect: '1:1' })
    const zoomed = getCropGeometry(1600, 1200, { ...DEFAULT_CROP, aspect: '1:1', zoom: 2 })
    expect(zoomed.cropSize[0]).toBeCloseTo(base.cropSize[0] / 2, 6)
    expect(zoomed.cropSize[1]).toBeCloseTo(base.cropSize[1] / 2, 6)
    expect(zoomed.cropWidthPx).toBeCloseTo(base.cropWidthPx / 2, 0)
  })

  it('clamps pan offsets to the available slack', () => {
    const center = getCropGeometry(1600, 1200, { ...DEFAULT_CROP, aspect: '1:1', zoom: 2 })
    const farLeft = getCropGeometry(1600, 1200, { ...DEFAULT_CROP, aspect: '1:1', zoom: 2, offsetX: -10 })
    const farRight = getCropGeometry(1600, 1200, { ...DEFAULT_CROP, aspect: '1:1', zoom: 2, offsetX: 10 })
    expect(farLeft.cropOrigin[0]).toBeCloseTo(0, 6)
    expect(farRight.cropOrigin[0] + farRight.cropSize[0]).toBeCloseTo(1, 6)
    expect(center.cropOrigin[0]).toBeGreaterThan(0)
  })

  it('ignores flip flags in geometry (the shader handles them)', () => {
    const normal = getCropGeometry(1600, 1200, { ...DEFAULT_CROP, aspect: '4:5', rotation: 90 })
    const flipped = getCropGeometry(1600, 1200, { ...DEFAULT_CROP, aspect: '4:5', rotation: 90, flipX: true, flipY: true })
    expect(flipped).toEqual(normal)
  })

  it('caps preview dimensions while keeping aspect ratio', () => {
    const geometry = getCropGeometry(8000, 6000, { ...DEFAULT_CROP, aspect: '4:5' })
    const preview = getPreviewDimensions(geometry, 1400)
    expect(Math.max(preview.width, preview.height)).toBeLessThanOrEqual(1400)
    expect(preview.width / preview.height).toBeCloseTo(4 / 5, 2)
  })

  it('exports all adjustment keys for schema checks', () => {
    expect(ADJUSTMENT_KEYS).toHaveLength(11)
  })
})
