import type { Preset } from '../../types'
import { usePresetThumbnail } from '../../hooks/use-preset-thumbnail'
import { useEditorStore } from '../../store/editor-store'
import { PresetCard } from '../ui/preset-card'

interface ThumbPresetCardProps {
  preset: Preset
  selected?: boolean
  favorite?: boolean
  onSelect: (id: string) => void
  onToggleFavorite?: (id: string) => void
  size?: 'default' | 'large'
}

export function ThumbPresetCard(props: ThumbPresetCardProps) {
  const image = useEditorStore((state) => state.image)
  const crop = useEditorStore((state) => state.crop)
  const thumbnail = usePresetThumbnail(props.preset, image, crop)
  return <PresetCard {...props} thumbnail={thumbnail} />
}
