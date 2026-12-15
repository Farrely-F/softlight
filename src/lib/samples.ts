export interface SamplePhoto {
  id: string
  label: string
  src: string
  filename: string
  alt: string
}

const base = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`

export const assetUrl = (path: string): string => `${base}${path.replace(/^\//, '')}`

export const SAMPLE_PHOTOS: SamplePhoto[] = [
  {
    id: 'coast',
    label: 'Coast',
    src: assetUrl('samples/coast.jpg'),
    filename: 'coast.jpg',
    alt: 'A quiet coastline at dusk',
  },
  {
    id: 'food',
    label: 'Brunch',
    src: assetUrl('samples/food.jpg'),
    filename: 'food.jpg',
    alt: 'A colorful brunch bowl seen from above',
  },
  {
    id: 'portrait',
    label: 'Portrait',
    src: assetUrl('samples/portrait.jpg'),
    filename: 'portrait.jpg',
    alt: 'A natural-light portrait',
  },
]
