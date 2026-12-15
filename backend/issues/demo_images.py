"""Draws simple illustrated "photos" for demo data with Pillow.

They are clearly labelled as demo images, so nobody mistakes them for real
evidence, but they make the feed and case pages look realistic for a demo.
"""
import io
import random

from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1200, 800


def _font(size):
    for name in ('arialbd.ttf', 'DejaVuSans-Bold.ttf', 'Arial Bold.ttf'):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()


def _sky(d, top, bottom, height):
    for y in range(height):
        t = y / max(height - 1, 1)
        d.line([(0, y), (W, y)], fill=tuple(int(a + (b - a) * t) for a, b in zip(top, bottom)))


def _blob(d, cx, cy, rx, ry, fill, rnd, points=18, jitter=0.25):
    """An irregular rounded shape (pothole, garbage pile, puddle...)."""
    import math
    pts = []
    for i in range(points):
        a = 2 * math.pi * i / points
        k = 1 + rnd.uniform(-jitter, jitter)
        pts.append((cx + math.cos(a) * rx * k, cy + math.sin(a) * ry * k))
    d.polygon(pts, fill=fill)


def _road(d, rnd):
    _sky(d, (150, 195, 230), (225, 235, 240), 300)
    d.rectangle([0, 260, W, H], fill=(120, 140, 95))  # roadside grass and verge
    d.rectangle([0, 300, W, H], fill=(150, 130, 100))  # dusty shoulder
    d.polygon([(470, 300), (730, 300), (W + 200, H), (-200, H)], fill=(88, 88, 92))  # road in perspective
    for i in range(6):  # dashed centre line
        y0 = 310 + i * 85
        w0, w1 = 3 + i * 2, 5 + i * 2
        d.polygon([(600 - w0, y0), (600 + w0, y0), (600 + w1, y0 + 45), (600 - w1, y0 + 45)], fill=(235, 225, 160))
    cx, cy = rnd.randint(420, 760), rnd.randint(560, 640)
    _blob(d, cx, cy, 190, 75, (60, 58, 55), rnd)        # broken edge
    _blob(d, cx, cy + 6, 160, 58, (35, 33, 32), rnd)     # hole
    _blob(d, cx + 20, cy + 15, 70, 18, (70, 95, 110), rnd)  # muddy water
    d.polygon([(980, 700), (1010, 600), (1040, 700)], fill=(240, 110, 30))  # traffic cone
    d.rectangle([990, 640, 1030, 655], fill=(250, 250, 250))


def _streetlight(d, rnd):
    _sky(d, (25, 35, 70), (70, 70, 110), H)
    d.rectangle([0, 620, W, H], fill=(45, 45, 50))
    lit = rnd.randint(0, 4)
    for i, x in enumerate(range(120, W, 240)):
        top = 220 + i * 15
        d.rectangle([x, top, x + 12, 640], fill=(90, 95, 100))
        d.rectangle([x, top, x + 80, top + 10], fill=(90, 95, 100))
        color = (255, 230, 140) if i == lit else (60, 62, 68)
        d.ellipse([x + 60, top + 5, x + 100, top + 30], fill=color)
        if i == lit:
            d.polygon([(x + 65, top + 30), (x + 95, top + 30), (x + 160, 640), (x, 640)], fill=(95, 90, 80))


def _drain(d, rnd):
    d.rectangle([0, 0, W, H], fill=(150, 130, 105))
    d.rectangle([0, 0, W, 180], fill=(205, 195, 180))  # wall
    d.polygon([(0, 380), (W, 330), (W, 560), (0, 610)], fill=(85, 90, 85))  # channel
    d.polygon([(0, 430), (W, 380), (W, 540), (0, 580)], fill=(80, 105, 110))  # dirty water
    colors = [(230, 60, 60), (240, 240, 245), (60, 130, 220), (250, 200, 50), (40, 160, 90)]
    for _ in range(45):  # plastic waste
        x, y = rnd.randint(0, W), rnd.randint(400, 560)
        d.rectangle([x, y, x + rnd.randint(15, 45), y + rnd.randint(8, 25)], fill=rnd.choice(colors))
    _blob(d, 600, 700, 380, 60, (95, 120, 125), rnd)  # overflow puddle on the lane


def _water(d, rnd):
    d.rectangle([0, 0, W, H], fill=(215, 205, 185))
    d.rectangle([0, 560, W, H], fill=(140, 130, 115))
    d.rectangle([570, 150, 600, 420], fill=(120, 125, 130))  # pipe
    d.rectangle([520, 380, 660, 420], fill=(150, 155, 160))  # tap
    d.rectangle([640, 405, 660, 450], fill=(150, 155, 160))
    for i, x in enumerate((380, 560, 740)):  # empty buckets waiting in a line
        c = [(40, 110, 200), (220, 70, 60), (60, 160, 90)][i]
        d.polygon([(x, 560), (x + 120, 560), (x + 105, 700), (x + 15, 700)], fill=c)
        d.ellipse([x, 545, x + 120, 575], fill=tuple(max(0, v - 50) for v in c))


def _waste(d, rnd):
    d.rectangle([0, 0, W, H], fill=(190, 180, 165))
    d.rectangle([0, 0, W, 330], fill=(225, 215, 190))  # school wall
    d.rectangle([800, 80, 1100, 330], fill=(120, 80, 50))  # gate
    d.rectangle([0, 600, W, H], fill=(150, 140, 125))
    palette = [(40, 40, 45), (70, 120, 60), (200, 60, 50), (230, 230, 235), (60, 90, 170), (120, 90, 60)]
    for _ in range(70):
        x, y = rnd.randint(150, 760), rnd.randint(420, 690)
        _blob(d, x, y, rnd.randint(20, 55), rnd.randint(15, 40), rnd.choice(palette), rnd, points=10, jitter=0.35)


def _park(d, rnd):
    _sky(d, (160, 205, 235), (230, 240, 245), 350)
    d.rectangle([0, 330, W, H], fill=(105, 160, 85))
    d.rectangle([150, 250, 170, 620], fill=(110, 75, 50))  # swing frame
    d.rectangle([450, 250, 470, 620], fill=(110, 75, 50))
    d.rectangle([150, 240, 470, 260], fill=(110, 75, 50))
    d.line([(250, 260), (250, 520)], fill=(80, 80, 85), width=5)
    d.line([(330, 260), (300, 470)], fill=(80, 80, 85), width=5)  # broken chain hanging
    d.polygon([(235, 560), (320, 520), (330, 540), (245, 580)], fill=(150, 60, 40))  # fallen seat
    d.rectangle([700, 520, 1050, 545], fill=(140, 95, 60))  # bench seat, one end collapsed
    d.polygon([(1050, 545), (1050, 520), (1090, 600), (1070, 610)], fill=(140, 95, 60))
    d.rectangle([720, 545, 740, 620], fill=(70, 70, 75))


SCENES = {
    'road': _road, 'streetlight': _streetlight, 'drainage': _drain, 'water': _water,
    'waste': _waste, 'public_facility': _park, 'other': _park,
}


def make_demo_image(category: str, caption: str, seed: int) -> bytes:
    """Return JPEG bytes of an illustrated scene for the category."""
    rnd = random.Random(seed)
    img = Image.new('RGB', (W, H))
    d = ImageDraw.Draw(img)
    SCENES.get(category, _park)(d, rnd)
    img = img.filter(ImageFilter.GaussianBlur(1.2))  # soften the hard vector edges a little

    d = ImageDraw.Draw(img, 'RGBA')
    d.rectangle([0, H - 70, W, H], fill=(12, 47, 66, 215))
    d.text((24, H - 54), 'CivicProof demo image', font=_font(30), fill=(255, 255, 255))
    d.text((W - 24, H - 50), caption, font=_font(24), fill=(200, 225, 235), anchor='ra')

    buf = io.BytesIO()
    img.save(buf, 'JPEG', quality=85)
    return buf.getvalue()
