"""Generates Softlight's app icons from one drawing. Run: python3 scripts/generate-icons.py (needs Pillow)."""
from PIL import Image, ImageDraw, ImageChops
import os

OUT = os.path.join(os.path.dirname(__file__), '..', 'public')
S = 1024  # master canvas
BG = (13, 12, 12)
CREAM = (244, 241, 239)
PINK = (244, 114, 208)

def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

def mark(size, scale=1.0, bg=True, rounded=True):
    """Dark tile, cream lens ring, glowing orb with a glint."""
    ss = 2  # supersample
    n = S * ss
    img = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if bg:
        r = int(n * 0.225) if rounded else 0
        d.rounded_rectangle((0, 0, n - 1, n - 1), radius=r, fill=BG + (255,)) if rounded else d.rectangle((0, 0, n, n), fill=BG + (255,))
    c = n / 2
    ring_r = n * 0.30 * scale
    ring_w = n * 0.070 * scale
    d.ellipse((c - ring_r - ring_w / 2, c - ring_r - ring_w / 2, c + ring_r + ring_w / 2, c + ring_r + ring_w / 2), fill=CREAM + (255,))
    inner = ring_r - ring_w / 2
    d.ellipse((c - inner, c - inner, c + inner, c + inner), fill=BG + (255,))
    # orb: radial gradient cream -> pink, offset toward the lower-left like warm light
    orb_r = int(n * 0.155 * scale)
    grad = Image.radial_gradient('L').resize((orb_r * 2, orb_r * 2))  # 0 centre -> 255 edge
    orb = Image.new('RGB', (orb_r * 2, orb_r * 2))
    px = orb.load()
    gp = grad.load()
    for y in range(orb_r * 2):
        for x in range(orb_r * 2):
            px[x, y] = lerp(CREAM, PINK, min(1, gp[x, y] / 255 * 1.15))
    mask = Image.new('L', (orb_r * 2, orb_r * 2), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, orb_r * 2 - 1, orb_r * 2 - 1), fill=255)
    img.paste(orb, (int(c - orb_r), int(c - orb_r)), mask)
    # glint
    gr = n * 0.032 * scale
    gx, gy = c + ring_r * 0.72, c - ring_r * 0.72
    d.ellipse((gx - gr, gy - gr, gx + gr, gy + gr), fill=CREAM + (255,))
    return img.resize((size, size), Image.LANCZOS)

def save(name, img, flatten=False):
    if flatten:
        flat = Image.new('RGB', img.size, BG)
        flat.paste(img, mask=img.split()[3])
        img = flat
    img.save(os.path.join(OUT, name), optimize=True)
    print('wrote', name, img.size, img.mode)

save('icon-512.png', mark(512))
save('icon-192.png', mark(192))
# maskable: full-bleed, glyph inside the central 80% safe zone
save('icon-maskable-512.png', mark(512, scale=0.8, rounded=False), flatten=True)
# iOS rounds the corners itself and rejects transparency
save('apple-touch-icon.png', mark(180, scale=0.92, rounded=False), flatten=True)
mark(48).save(os.path.join(OUT, 'favicon.ico'), sizes=[(16, 16), (32, 32), (48, 48)])
print('wrote favicon.ico')
