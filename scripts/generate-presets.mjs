import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const outputPath = resolve(__dirname, '../src/presets/library.json')

const RANGES = {
  exposure: [-1.5, 1.5],
  contrast: [-1, 1],
  highlights: [-1, 1],
  shadows: [-1, 1],
  temperature: [-1, 1],
  tint: [-1, 1],
  vibrance: [-1, 1],
  saturation: [-1, 1],
  fade: [0, 1],
  grain: [0, 1],
  vignette: [0, 1],
}

const clamp = (value, [min, max]) => Math.min(max, Math.max(min, Number(value.toFixed(3))))

const shiftHue = (hex, degrees) => {
  const num = Number.parseInt(hex.slice(1), 16)
  const r = ((num >> 16) & 255) / 255
  const g = ((num >> 8) & 255) / 255
  const b = (num & 255) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  let h = 0
  let s = 0
  const l = (max + min) / 2

  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0)
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h /= 6
  }

  h = (h + degrees / 360 + 1) % 1

  const hueToRgb = (p, q, t) => {
    if (t < 0) t += 1
    if (t > 1) t -= 1
    if (t < 1 / 6) return p + (q - p) * 6 * t
    if (t < 1 / 2) return q
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
    return p
  }

  let nr = l
  let ng = l
  let nb = l
  if (s !== 0) {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s
    const p = 2 * l - q
    nr = hueToRgb(p, q, h + 1 / 3)
    ng = hueToRgb(p, q, h)
    nb = hueToRgb(p, q, h - 1 / 3)
  }

  const toHex = (v) => Math.round(v * 255).toString(16).padStart(2, '0')
  return `#${toHex(nr)}${toHex(ng)}${toHex(nb)}`
}

const slugify = (value) =>
  value
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')

const families = [
  {
    id: 'clean',
    name: 'Clean & Bright',
    blurb: 'Airy, quiet, and effortless — for bright interiors and clean feeds.',
    vibe: 'clean',
    tags: ['indoor', 'landscape', 'portrait', 'travel'],
    colors: ['#f4f0e8', '#c9d8d2', '#6f8c8b'],
    strength: 0.85,
    base: {
      exposure: 0.22,
      contrast: -0.05,
      highlights: -0.18,
      shadows: 0.32,
      temperature: -0.06,
      tint: 0,
      vibrance: 0.12,
      saturation: -0.04,
      fade: 0.04,
      grain: 0.02,
      vignette: 0,
    },
    variants: [
      { name: 'Fresh Air', tweak: { exposure: 0.1, shadows: 0.06, temperature: -0.05 }, note: 'For bright windows and open skies.' },
      { name: 'White Linen', tweak: { contrast: -0.08, highlights: -0.08, fade: 0.06 }, note: 'Soft whites with room to breathe.' },
      { name: 'Morning Light', tweak: { temperature: 0.12, exposure: 0.04, shadows: 0.04 }, note: 'A gentle warm start to the day.' },
      { name: 'Cloud Nine', tweak: { exposure: 0.12, contrast: -0.1, vignette: 0.02 }, note: 'Lifted and weightless.' },
      { name: 'Pure', tweak: { saturation: -0.06, vibrance: 0.05, temperature: -0.04 }, note: 'Quiet color, nothing shouting.' },
      { name: 'Daylight', tweak: { contrast: 0.06, highlights: -0.06, temperature: -0.08 }, note: 'Crisp, honest, everyday light.' },
      { name: 'Cotton', tweak: { fade: 0.1, contrast: -0.07, grain: 0.04 }, note: 'A soft wash for busy scenes.' },
      { name: 'Soft Focus', tweak: { contrast: -0.12, highlights: -0.12, fade: 0.08 }, note: 'Dreamy without losing the detail.' },
      { name: 'Sunroom', tweak: { temperature: 0.2, exposure: 0.06, shadows: 0.05 }, note: 'Warm glass and afternoon quiet.' },
      { name: 'Clean Slate', tweak: { saturation: -0.1, contrast: 0.04, temperature: -0.02 }, note: 'Neutral tones for a tidy grid.' },
      { name: 'Open Sky', tweak: { vibrance: 0.12, temperature: -0.12, highlights: -0.08 }, note: 'Cool blue air, open horizons.' },
      { name: 'Ivory', tweak: { temperature: 0.08, fade: 0.06, grain: 0.03 }, note: 'Creamy highlights with a soft edge.' },
    ],
  },
  {
    id: 'warm',
    name: 'Warm & Golden',
    blurb: 'Golden-hour skin, honeyed highlights, and a little sun on everything.',
    vibe: 'warm',
    tags: ['portrait', 'food', 'indoor', 'travel', 'landscape'],
    colors: ['#f5d9b4', '#e58f4c', '#8f4b2d'],
    strength: 0.9,
    base: {
      exposure: 0.12,
      contrast: 0.05,
      highlights: -0.12,
      shadows: 0.2,
      temperature: 0.42,
      tint: 0.04,
      vibrance: 0.2,
      saturation: 0.04,
      fade: 0.05,
      grain: 0.05,
      vignette: 0.06,
    },
    variants: [
      { name: 'Golden Hour', tweak: { shadows: 0.06, highlights: -0.05, grain: 0.05 }, note: 'The last good light, bottled.' },
      { name: 'Honey', tweak: { temperature: 0.14, exposure: 0.05, fade: 0.04 }, note: 'Sweet, thick light.' },
      { name: 'Amber', tweak: { temperature: 0.08, contrast: 0.08, saturation: 0.05 }, note: 'Deep, glowing color.' },
      { name: 'Peach Fizz', tweak: { temperature: 0.05, tint: 0.08, vibrance: 0.08 }, note: 'Playful and flushed.' },
      { name: 'Sunkissed', tweak: { exposure: 0.1, highlights: -0.08, vibrance: 0.1 }, note: 'Like you just came back from the beach.' },
      { name: 'Caramel', tweak: { temperature: 0.06, fade: 0.08, shadows: 0.06 }, note: 'Soft, rich, and slow.' },
      { name: 'Candlelight', tweak: { exposure: -0.06, temperature: 0.16, vignette: 0.1, grain: 0.08 }, note: 'For low light and late dinners.' },
      { name: 'Terracotta', tweak: { saturation: 0.06, contrast: 0.08, fade: 0.02 }, note: 'Sun-baked earth tones.' },
      { name: 'Apricot', tweak: { temperature: 0.08, tint: 0.06, vibrance: 0.12 }, note: 'Bright, fruity warmth.' },
      { name: 'Summer Skin', tweak: { exposure: 0.06, highlights: -0.1, saturation: -0.03, vibrance: 0.08 }, note: 'Kinder to skin, generous with glow.' },
      { name: 'Brass', tweak: { contrast: 0.1, saturation: 0.04, temperature: 0.02 }, note: 'Polished, vintage-metal warmth.' },
      { name: 'Chai', tweak: { temperature: 0.06, fade: 0.1, grain: 0.1, contrast: -0.04 }, note: 'Spiced, milky, slow afternoon.' },
    ],
  },
  {
    id: 'film',
    name: 'Film & Grain',
    blurb: 'Faded blacks, soft color, and enough grain to feel like a memory.',
    vibe: 'film',
    tags: ['portrait', 'travel', 'landscape', 'indoor', 'food'],
    colors: ['#d8c8a8', '#b68a5b', '#4d6459'],
    strength: 0.88,
    base: {
      exposure: 0,
      contrast: -0.05,
      highlights: -0.18,
      shadows: 0.16,
      temperature: 0.16,
      tint: 0.02,
      vibrance: 0.08,
      saturation: -0.1,
      fade: 0.22,
      grain: 0.28,
      vignette: 0.16,
    },
    variants: [
      { name: 'Warm Grain', tweak: { temperature: 0.12, fade: 0.06, grain: 0.06 }, note: 'A wearable everyday film look.' },
      { name: 'Color Negative', tweak: { contrast: 0.06, saturation: 0.06, fade: -0.04 }, note: 'Rounded contrast, honest color.' },
      { name: 'Daylight Film', tweak: { temperature: 0.04, exposure: 0.06, grain: 0.04 }, note: 'Made for 2 p.m. and nowhere to be.' },
      { name: 'Cinestill Glow', tweak: { highlights: 0.08, temperature: 0.06, grain: 0.06, contrast: 0.04 }, note: 'Halation-ish glow around the bright bits.' },
      { name: 'Faded Print', tweak: { fade: 0.12, contrast: -0.08, saturation: -0.06 }, note: 'Straight from the bottom of a drawer.' },
      { name: 'Soft Negative', tweak: { contrast: -0.1, fade: 0.08, grain: 0.04 }, note: 'Low-drama, easy to love.' },
      { name: '35mm', tweak: { grain: 0.1, contrast: 0.08, vignette: 0.06 }, note: 'A little imperfect, on purpose.' },
      { name: 'Matte Film', tweak: { fade: 0.14, contrast: -0.12, shadows: 0.06 }, note: 'Flat blacks with a soft finish.' },
      { name: 'Expired', tweak: { tint: 0.08, temperature: -0.08, fade: 0.08, saturation: 0.04 }, note: 'Slightly off, in the nicest way.' },
      { name: 'Green Shift', tweak: { tint: -0.06, temperature: -0.06, grain: 0.06 }, note: 'Cool, mossy shadows.' },
      { name: 'Sunday Roll', tweak: { exposure: 0.08, temperature: 0.1, fade: 0.05 }, note: 'Lazy afternoon color.' },
      { name: 'Grainy Portrait', tweak: { grain: 0.12, contrast: 0.06, vignette: 0.1, saturation: -0.04 }, note: 'Texture that flatters faces.' },
    ],
  },
  {
    id: 'moody',
    name: 'Moody & Cinematic',
    blurb: 'Deep shadows, restrained color, and a story in every frame.',
    vibe: 'moody',
    tags: ['night', 'portrait', 'travel', 'landscape', 'indoor'],
    colors: ['#20343a', '#2d5f64', '#c46a3a'],
    strength: 0.86,
    base: {
      exposure: -0.22,
      contrast: 0.26,
      highlights: -0.24,
      shadows: -0.12,
      temperature: -0.14,
      tint: 0.02,
      vibrance: 0.16,
      saturation: -0.08,
      fade: 0.08,
      grain: 0.18,
      vignette: 0.34,
    },
    variants: [
      { name: 'Cinematic', tweak: { contrast: 0.08, vignette: 0.06, grain: 0.04 }, note: 'Widescreen drama for a square feed.' },
      { name: 'Noir', tweak: { saturation: -0.2, contrast: 0.12, temperature: -0.06 }, note: 'Hard light, soft feelings.' },
      { name: 'Storm', tweak: { temperature: -0.12, contrast: 0.06, grain: 0.06 }, note: 'Heavy skies, clean lines.' },
      { name: 'Midnight', tweak: { exposure: -0.1, vignette: 0.08, temperature: -0.06 }, note: 'After-hours blue.' },
      { name: 'Moody Blue', tweak: { tint: -0.04, saturation: 0.04, highlights: -0.04 }, note: 'Cool, quiet, composed.' },
      { name: 'Shadow Play', tweak: { contrast: 0.1, shadows: -0.1, vignette: 0.06 }, note: 'Let the dark do the talking.' },
      { name: 'Teal & Ember', tweak: { tint: 0.06, temperature: 0.06, saturation: 0.08 }, note: 'Warm skin against cool shadow.' },
      { name: 'Dusk', tweak: { exposure: -0.04, fade: 0.04, temperature: -0.04 }, note: 'The ten minutes after sunset.' },
      { name: 'Undertone', tweak: { shadows: 0.1, exposure: 0.06, contrast: -0.04 }, note: 'Moody that still shows the details.' },
      { name: 'Velvet', tweak: { fade: 0.1, contrast: -0.06, grain: 0.04 }, note: 'Soft, dark, and plush.' },
      { name: 'Smoke', tweak: { fade: 0.12, saturation: -0.1, temperature: 0.04 }, note: 'Desaturated haze.' },
      { name: 'After Hours', tweak: { exposure: -0.06, vignette: 0.06, grain: 0.06, temperature: 0.08 }, note: 'Warm windows in a cold city.' },
    ],
  },
  {
    id: 'pastel',
    name: 'Pastel & Dreamy',
    blurb: 'Low-contrast color and soft light for a gentle, lifted feed.',
    vibe: 'pastel',
    tags: ['portrait', 'food', 'indoor', 'travel'],
    colors: ['#f4d8e1', '#c9d8f0', '#f0dfb8'],
    strength: 0.84,
    base: {
      exposure: 0.28,
      contrast: -0.2,
      highlights: -0.08,
      shadows: 0.34,
      temperature: 0.1,
      tint: 0.08,
      vibrance: -0.04,
      saturation: -0.18,
      fade: 0.18,
      grain: 0.05,
      vignette: 0,
    },
    variants: [
      { name: 'Cotton Candy', tweak: { tint: 0.06, saturation: 0.04, exposure: 0.04 }, note: 'Pink, blue, and sugar-spun.' },
      { name: 'Lavender Haze', tweak: { tint: 0.08, temperature: -0.06, contrast: -0.04 }, note: 'A cool violet wash.' },
      { name: 'Peach Cream', tweak: { temperature: 0.12, tint: 0.04, fade: 0.04 }, note: 'Soft and sunkissed.' },
      { name: 'Seafoam', tweak: { tint: -0.08, temperature: -0.06, vibrance: 0.06 }, note: 'Cool, clean, and calm.' },
      { name: 'Dream', tweak: { fade: 0.08, contrast: -0.08, highlights: -0.04 }, note: 'The world with a soft filter on.' },
      { name: 'Soft Pop', tweak: { saturation: 0.1, vibrance: 0.08, contrast: 0.04 }, note: 'Pastel, but make it lively.' },
      { name: 'Sherbet', tweak: { temperature: 0.08, tint: 0.06, exposure: 0.05 }, note: 'Bright, fruity, and light.' },
      { name: 'Fairy Dust', tweak: { grain: 0.06, fade: 0.08, highlights: -0.04 }, note: 'A little shimmer, a little haze.' },
      { name: 'Powder', tweak: { saturation: -0.08, contrast: -0.06, fade: 0.04 }, note: 'Matte and muted.' },
      { name: 'Sunday', tweak: { exposure: 0.06, shadow: 0.04, temperature: 0.04 }, note: 'Slow morning, soft light.' },
      { name: 'Petal', tweak: { tint: 0.06, saturation: -0.04, fade: 0.04 }, note: 'Delicate and floral.' },
      { name: 'Milk Tea', tweak: { temperature: 0.1, fade: 0.06, contrast: -0.04, grain: 0.04 }, note: 'Creamy, warm, and low-key.' },
    ],
  },
  {
    id: 'bw',
    name: 'Black & White',
    blurb: 'Monochrome with presence — from silver-print softness to editorial contrast.',
    vibe: 'bw',
    tags: ['portrait', 'travel', 'indoor', 'landscape', 'night'],
    colors: ['#efede8', '#8f8d88', '#1c1b19'],
    strength: 0.92,
    base: {
      exposure: 0.04,
      contrast: 0.16,
      highlights: -0.16,
      shadows: 0.14,
      temperature: 0,
      tint: 0,
      vibrance: 0,
      saturation: -1,
      fade: 0.05,
      grain: 0.2,
      vignette: 0.16,
    },
    variants: [
      { name: 'Classic B&W', tweak: { contrast: 0.06, grain: 0.04 }, note: 'The reliable one.' },
      { name: 'Silver', tweak: { highlights: -0.06, grain: 0.06, contrast: 0.04 }, note: 'Bright and metallic.' },
      { name: 'Charcoal', tweak: { contrast: 0.1, shadows: -0.06, vignette: 0.06 }, note: 'Deep and graphic.' },
      { name: 'High Key', tweak: { exposure: 0.22, contrast: -0.14, shadows: 0.2, vignette: -0.12 }, note: 'Light, open, and airy.' },
      { name: 'Low Key', tweak: { exposure: -0.24, contrast: 0.12, vignette: 0.14, grain: 0.06 }, note: 'Dark, focused, and intense.' },
      { name: 'Matte Mono', tweak: { fade: 0.16, contrast: -0.14, grain: 0.06 }, note: 'Soft blacks for a quiet frame.' },
      { name: 'Contrast Noir', tweak: { contrast: 0.16, highlights: -0.06, vignette: 0.06 }, note: 'Bold shapes and crisp edges.' },
      { name: 'Platinum', tweak: { exposure: 0.1, fade: 0.04, grain: 0.04, contrast: 0.04 }, note: 'Fine, luminous print tones.' },
      { name: 'Grainy B&W', tweak: { grain: 0.16, contrast: 0.04 }, note: 'Texture first.' },
      { name: 'Soft Mono', tweak: { contrast: -0.16, fade: 0.08, shadows: 0.12 }, note: 'Gentle enough for skin.' },
      { name: 'Editorial', tweak: { contrast: 0.1, highlights: -0.04, shadows: 0.06, grain: 0.06 }, note: 'Magazine-ready structure.' },
      { name: 'Ink', tweak: { contrast: 0.12, fade: -0.02, vignette: 0.08, grain: 0.04 }, note: 'Rich black, clean white.' },
    ],
  },
  {
    id: 'food',
    name: 'Food & Table',
    blurb: 'Warm, appetizing color that makes the plate the main character.',
    vibe: 'vivid',
    tags: ['food', 'indoor'],
    colors: ['#f0d9a8', '#d98745', '#5d7a4a'],
    strength: 0.9,
    base: {
      exposure: 0.14,
      contrast: 0.12,
      highlights: -0.16,
      shadows: 0.2,
      temperature: 0.24,
      tint: 0.04,
      vibrance: 0.3,
      saturation: 0.08,
      fade: 0,
      grain: 0.02,
      vignette: 0.1,
    },
    variants: [
      { name: 'Appetite', tweak: { vibrance: 0.08, contrast: 0.04, saturation: 0.04 }, note: 'Color that leans in.' },
      { name: 'Brunch', tweak: { exposure: 0.08, highlights: -0.04, temperature: 0.04 }, note: 'Bright, lazy, and sunny.' },
      { name: 'Farm Fresh', tweak: { saturation: -0.04, vibrance: 0.04, temperature: -0.04 }, note: 'Clean greens, natural color.' },
      { name: 'Golden Plate', tweak: { temperature: 0.08, shadows: 0.04, vignette: 0.04 }, note: 'Warm restaurant light.' },
      { name: 'Cafe', tweak: { temperature: 0.12, fade: 0.06, grain: 0.08, contrast: -0.04 }, note: 'A little film with your coffee.' },
      { name: 'Citrus', tweak: { vibrance: 0.12, saturation: 0.04, exposure: 0.04 }, note: 'Zesty and bright.' },
      { name: 'Berry', tweak: { tint: 0.08, saturation: 0.06, temperature: -0.04 }, note: 'Rich reds and purples.' },
      { name: 'Roast', tweak: { exposure: -0.06, contrast: 0.08, temperature: 0.06, vignette: 0.06 }, note: 'Deeper, toasted tones.' },
      { name: 'Dessert', tweak: { exposure: 0.08, fade: 0.04, tint: 0.04 }, note: 'Soft, sweet, and pastel.' },
      { name: 'Fresh Market', tweak: { vibrance: 0.08, contrast: 0.04, temperature: 0.04, saturation: -0.02 }, note: 'Picked this morning.' },
      { name: 'Table Light', tweak: { shadows: 0.08, exposure: 0.06, highlights: -0.06 }, note: 'Window light, no flash.' },
      { name: 'Picnic', tweak: { temperature: 0.06, vibrance: 0.06, fade: 0.06, grain: 0.04 }, note: 'Easy, outdoors, film-ish.' },
    ],
  },
  {
    id: 'travel',
    name: 'Travel & Vivid',
    blurb: 'Blue skies, sun-warmed streets, and color that earns its passport.',
    vibe: 'vivid',
    tags: ['travel', 'landscape'],
    colors: ['#f1e6c8', '#3f8ea8', '#e28a4a'],
    strength: 0.88,
    base: {
      exposure: 0.1,
      contrast: 0.18,
      highlights: -0.2,
      shadows: 0.24,
      temperature: 0.06,
      tint: 0,
      vibrance: 0.34,
      saturation: 0.08,
      fade: 0.02,
      grain: 0.04,
      vignette: 0.08,
    },
    variants: [
      { name: 'Wanderlust', tweak: { vibrance: 0.08, contrast: 0.04, exposure: 0.04 }, note: 'Make any place feel like a postcard.' },
      { name: 'Postcard', tweak: { highlights: -0.04, saturation: 0.04, temperature: 0.04 }, note: 'Warm, friendly, and saturated.' },
      { name: 'Coastline', tweak: { temperature: -0.08, tint: -0.04, shadows: 0.04 }, note: 'Salt air and blue water.' },
      { name: 'City Break', tweak: { contrast: 0.06, highlights: -0.06, grain: 0.04 }, note: 'Concrete, glass, and late lunch.' },
      { name: 'Mountain Air', tweak: { temperature: -0.06, shadows: 0.06, saturation: -0.04, vibrance: 0.04 }, note: 'Cool, crisp, and wide open.' },
      { name: 'Road Trip', tweak: { temperature: 0.1, fade: 0.04, grain: 0.04, contrast: 0.04 }, note: 'Windows down, film warm.' },
      { name: 'Tropical', tweak: { vibrance: 0.08, saturation: 0.06, exposure: 0.04, tint: 0.04 }, note: 'Lush and bright.' },
      { name: 'Old Town', tweak: { temperature: 0.1, saturation: 0.04, contrast: -0.04, fade: 0.04 }, note: 'Sun-baked streets.' },
      { name: 'Blue Hour', tweak: { temperature: -0.12, exposure: -0.08, tint: 0.04, shadows: 0.06 }, note: 'The city just before dark.' },
      { name: 'Sunset Boulevard', tweak: { temperature: 0.14, tint: 0.04, highlights: -0.04, vignette: 0.04 }, note: 'Golden and a little theatrical.' },
      { name: 'Atlas', tweak: { contrast: 0.06, saturation: 0.04, temperature: 0.02 }, note: 'Rich, editorial, and grounded.' },
      { name: 'Passport', tweak: { vibrance: 0.06, fade: 0.04, grain: 0.04, exposure: 0.04 }, note: 'A faded stamp in a full book.' },
    ],
  },
  {
    id: 'portrait',
    name: 'Portrait & Skin',
    blurb: 'Warm, soft, and skin-first — flattering color without the plastic glow.',
    vibe: 'warm',
    tags: ['portrait', 'indoor', 'travel'],
    colors: ['#e7c0a4', '#d18b73', '#6d4b42'],
    strength: 0.86,
    base: {
      exposure: 0.1,
      contrast: 0,
      highlights: -0.14,
      shadows: 0.28,
      temperature: 0.16,
      tint: 0.03,
      vibrance: 0.12,
      saturation: -0.04,
      fade: 0.05,
      grain: 0.04,
      vignette: 0.16,
    },
    variants: [
      { name: 'Soft Skin', tweak: { highlights: -0.06, contrast: -0.04, fade: 0.04 }, note: 'Gentle on faces, easy on the eye.' },
      { name: 'Studio Glow', tweak: { highlights: 0.04, exposure: 0.06, shadows: 0.04 }, note: 'Softbox light, editorial finish.' },
      { name: 'Natural', tweak: { saturation: 0.04, temperature: -0.04, vibrance: 0.04 }, note: 'Like you, on a good day.' },
      { name: 'Golden Skin', tweak: { temperature: 0.08, exposure: 0.04, shadows: 0.04 }, note: 'A little extra sun.' },
      { name: 'Beauty', tweak: { contrast: 0.06, highlights: -0.06, vibrance: 0.06 }, note: 'Clean, polished, close-up ready.' },
      { name: 'Editorial Skin', tweak: { contrast: 0.08, saturation: -0.06, highlights: -0.04 }, note: 'Less glow, more character.' },
      { name: 'Backlit', tweak: { highlights: 0.06, shadows: 0.08, exposure: 0.04, fade: 0.04 }, note: 'Soft halos around the edges.' },
      { name: 'Window Light', tweak: { contrast: -0.06, shadows: 0.06, temperature: -0.04 }, note: 'Quiet, directional, honest.' },
      { name: 'Warm Portrait', tweak: { temperature: 0.08, tint: 0.04, saturation: 0.04 }, note: 'Rich and inviting.' },
      { name: 'Cool Portrait', tweak: { temperature: -0.12, tint: 0.04, saturation: -0.04 }, note: 'A clean, modern edge.' },
      { name: 'Rose', tweak: { tint: 0.1, temperature: 0.04, fade: 0.04 }, note: 'A soft flush of color.' },
      { name: 'Soft Contrast', tweak: { contrast: -0.1, fade: 0.06, grain: 0.04 }, note: 'Low-key, film-soft skin.' },
    ],
  },
  {
    id: 'night',
    name: 'Night & Neon',
    blurb: 'City light, deep blue, and a hint of electric color.',
    vibe: 'moody',
    tags: ['night', 'travel'],
    colors: ['#182036', '#3f5f9c', '#e24f6b'],
    strength: 0.85,
    base: {
      exposure: 0.06,
      contrast: 0.2,
      highlights: -0.22,
      shadows: 0.34,
      temperature: -0.24,
      tint: 0.08,
      vibrance: 0.26,
      saturation: 0.02,
      fade: 0.05,
      grain: 0.24,
      vignette: 0.3,
    },
    variants: [
      { name: 'Neon', tweak: { tint: 0.08, vibrance: 0.08, contrast: 0.04 }, note: 'Pink and blue after dark.' },
      { name: 'City Lights', tweak: { highlights: -0.04, exposure: 0.04, grain: 0.04 }, note: 'Bokeh and traffic streaks.' },
      { name: 'Night Owl', tweak: { exposure: 0.06, shadows: 0.06, vignette: 0.04 }, note: 'Still awake, still shooting.' },
      { name: 'After Dark', tweak: { exposure: -0.08, contrast: 0.06, fade: 0.04 }, note: 'Deep, quiet black.' },
      { name: 'Blue Hour', tweak: { temperature: -0.08, exposure: 0.04, fade: 0.04, tint: 0.04 }, note: 'Cool and cinematic.' },
      { name: 'Starlight', tweak: { grain: 0.06, highlights: -0.06, shadows: 0.04 }, note: 'For the sky, not the street.' },
      { name: 'Streetlight', tweak: { temperature: 0.1, exposure: 0.04, vignette: 0.04 }, note: 'Warm sodium glow against blue.' },
      { name: 'Late Night', tweak: { fade: 0.08, saturation: -0.04, grain: 0.06 }, note: 'Lo-fi and a little hazy.' },
      { name: 'Electric', tweak: { vibrance: 0.1, contrast: 0.06, saturation: 0.04 }, note: 'Charged color.' },
      { name: 'Moonlit', tweak: { temperature: -0.08, exposure: 0.04, tint: -0.04 }, note: 'Pale, cool, and soft.' },
      { name: 'Cinema Night', tweak: { contrast: 0.06, tint: 0.04, grain: 0.04, vignette: 0.04 }, note: 'A24-ish shadows.' },
      { name: 'Midnight Oil', tweak: { exposure: -0.06, shadows: 0.04, contrast: 0.04, fade: 0.02 }, note: 'Rich blacks, quiet color.' },
    ],
  },
]

const presets = []

for (const family of families) {
  family.variants.forEach((variant, index) => {
    const params = {}
    for (const [key, baseValue] of Object.entries(family.base)) {
      const delta = variant.tweak[key] ?? 0
      let value = baseValue + delta
      if (family.id === 'bw' && (key === 'saturation' || key === 'vibrance')) {
        value = key === 'saturation' ? -1 : 0
      }
      params[key] = clamp(value, RANGES[key])
    }

    const id = `${family.id}-${slugify(variant.name)}`
    presets.push({
      id,
      name: variant.name,
      family: family.id,
      familyName: family.name,
      familyBlurb: family.blurb,
      familyColors: family.colors,
      vibe: family.vibe,
      tags: family.tags,
      note: variant.note,
      description: `${variant.note} ${family.blurb}`,
      recommendedStrength: Number(
        Math.min(1, Math.max(0.65, family.strength + (index % 3 === 0 ? 0.04 : 0) - (index % 4 === 0 ? 0.02 : 0))).toFixed(2),
      ),
      swatches: [
        shiftHue(family.colors[0], index * 3),
        shiftHue(family.colors[1], index * 5),
        shiftHue(family.colors[2], index * 7),
      ],
      featured: index === 0,
      params,
    })
  })
}

await mkdir(dirname(outputPath), { recursive: true })
await writeFile(outputPath, `${JSON.stringify(presets, null, 2)}\n`)
console.log(`Wrote ${presets.length} presets from ${families.length} families to ${outputPath}`)
