"""
Build the interactive Gemini head assets from src/assets/hero/saurav-head-last.webp (720x870).

Outputs (all in the 720x870 image space of the source still):
  src/assets/hero/saurav-g-base.webp     face with both irises painted out (row-interpolated sclera)
  src/assets/hero/saurav-g-iris-L.png    movable iris sprite, viewer's-left eye
  src/assets/hero/saurav-g-iris-R.png    movable iris sprite, viewer's-right eye
  src/assets/hero/saurav-g-glint-L.png   static wet-eye specular that sits ABOVE the moving iris
  src/components/geminiEyes.ts           eye-socket geometry
  scripts/gemini-head/debug-sheet-*.png  rest / shifted / clean-base / original comparison

Rest frame (iris offset 0) reproduces the original still within the eye openings.
Run:  python3 scripts/gemini-head/build.py
"""
import json
import time
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'src/assets/hero/saurav-head-last.webp'
OUT = ROOT / 'src/assets/hero'
DBG = Path(__file__).resolve().parent

# Measured from luminance profiles + 10x grid crops (image px).
#  iris: (cx, cy, r) of the true iris disc (edge = dark limbal ring)
#  fill: x-range of the sclera repaint; samples taken just outside it on each row
#  glint: box of a static specular highlight on the sclera that must stay on top
#  upper/lower: eye-opening outline, traced tight to the visible sclera/iris
EYES = {
    'L': {
        'iris': (250.5, 464.0, 18.5),
        'fill': (220, 272),
        'glint': (219, 451, 234, 469),
        'upper': [(205, 466), (209, 462), (214, 458.5), (222, 456), (232, 453.5), (245, 452.5),
                  (258, 452.5), (266, 454), (272, 457.5), (277, 461.5), (279, 465.5)],
        'lower': [(278, 468.5), (272, 472), (266, 473), (260, 475), (250, 476.5), (240, 478),
                  (232, 477.5), (226, 476.5), (215, 473.5), (207, 469.5)],
    },
    'R': {
        'iris': (427.5, 459.5, 20.0),
        'fill': (404, 451),
        'glint': None,
        'upper': [(384, 463), (388, 459.5), (394, 456.5), (400, 454.5), (406, 452.5), (412, 450.5),
                  (425, 449.5), (438, 450), (447, 452.5), (455, 455.5), (462, 457.5), (468, 460),
                  (471, 462.5)],
        'lower': [(470, 464.5), (464, 468), (457, 471), (450, 473.5), (446, 474.5), (440, 475.5),
                  (430, 476), (420, 475.5), (410, 475), (400, 474), (392, 471.5), (386, 468)],
    },
}
SPRITE_PAD = 1.0  # sprite radius = r + pad (carries the soft limbal edge)
SS = 8

img = np.array(Image.open(SRC).convert('RGB')).astype(np.float32)
H, W = img.shape[:2]
clean = img.copy()
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)


def poly_mask(pts, blur=0.0):
    m = np.zeros((H * SS, W * SS), np.uint8)
    cv2.fillPoly(m, [np.array([[x * SS, y * SS] for x, y in pts], np.int32)], 255, lineType=cv2.LINE_AA)
    m = cv2.resize(m, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    return cv2.GaussianBlur(m, (0, 0), blur) if blur else m


geom, glints = {}, {}
for k, e in EYES.items():
    cx, cy, r = e['iris']
    poly = e['upper'] + e['lower']
    opening = poly_mask(poly)
    x0, x1 = e['fill']

    # ---- 1. clean socket: interpolate sclera across [x0, x1] row by row ----------
    fill = img.copy()
    ys = range(int(min(p[1] for p in poly)) - 2, int(max(p[1] for p in poly)) + 3)
    for y in ys:
        cl = np.median(img[y, x0 - 4:x0], axis=0)
        cr = np.median(img[y, x1 + 1:x1 + 5], axis=0)
        for x in range(x0, x1 + 1):
            t = (x - x0 + 0.5) / (x1 - x0 + 1)
            fill[y, x] = cl * (1 - t) + cr * t
    fill = cv2.GaussianBlur(fill, (0, 0), 0.7)
    band = ((XX >= x0) & (XX <= x1)).astype(np.float32)
    band = cv2.GaussianBlur(band, (0, 0), 0.8)
    a = (band * poly_mask(poly, 0.8) ** 0.5)[..., None]  # bleed a hair past the lid line
    clean = clean * (1 - a) + fill * a

    # ---- 2. static glint (white, alpha so that glint-over-clean == original) -----
    g = np.zeros((H, W), np.float32)
    if e['glint']:
        gx0, gy0, gx1, gy1 = e['glint']
        sl = np.s_[gy0:gy1, gx0:gx1]
        lum_o = img[sl].mean(-1)
        lum_c = clean[sl].mean(-1)
        g[sl] = np.clip((lum_o - lum_c) / np.maximum(255 - lum_c, 1), 0, 1)
        g[sl] *= (g[sl] > 0.04)
        g = cv2.GaussianBlur(g, (0, 0), 0.5) * opening
        ys_, xs_ = np.where(g > 0.01)
        bx0, by0, bx1, by1 = xs_.min(), ys_.min(), xs_.max() + 1, ys_.max() + 1
        rgba = np.zeros((by1 - by0, bx1 - bx0, 4), np.uint8)
        rgba[..., :3] = 255
        rgba[..., 3] = np.clip(g[by0:by1, bx0:bx1] * 255, 0, 255)
        Image.fromarray(rgba, 'RGBA').save(OUT / f'saurav-g-glint-{k}.png', optimize=True)
        glints[k] = {'x': int(bx0), 'y': int(by0), 'w': int(bx1 - bx0), 'h': int(by1 - by0)}

    # ---- 3. iris sprite ------------------------------------------------------------
    rs = r + SPRITE_PAD
    R = int(np.ceil(rs)) + 1
    size = 2 * R
    ox, oy = int(round(cx)) - R, int(round(cy)) - R
    sl = np.s_[oy:oy + size, ox:ox + size]
    dd = np.sqrt((XX[sl] - cx) ** 2 + (YY[sl] - cy) ** 2)
    # verbatim original pixels (incl. the soft limbal edge); patch-free clean pixels under the glint
    src = np.where((g[sl] > 0.15)[..., None] & (dd > r)[..., None], clean[sl], img[sl])
    vis = poly_mask(poly)[sl] > 0.02  # visible at rest (tight opening + AA edge)
    in_disc = dd <= rs + 0.5
    known = vis & in_disc
    ring = np.median(img[sl][(dd > r - 3) & (dd <= r) & (opening[sl] > 0.9)], axis=0)
    work = src.copy()
    work[~in_disc] = ring
    hole = (in_disc & ~known).astype(np.uint8) * 255  # iris hidden under the lids at rest
    work = cv2.inpaint(np.clip(work, 0, 255).astype(np.uint8), hole, 4, cv2.INPAINT_TELEA).astype(np.float32)
    alpha = np.clip((rs - dd) / 1.0 + 0.5, 0, 1)
    sprite = np.dstack([np.clip(work, 0, 255), alpha * 255]).astype(np.uint8)
    Image.fromarray(sprite, 'RGBA').save(OUT / f'saurav-g-iris-{k}.png', optimize=True)

    # lid colours for the blink overlay (sampled just above / below the opening)
    top = min(p[1] for p in e['upper'])
    upper = np.median(img[int(top) - 7:int(top) - 3, int(cx - r):int(cx + r)].reshape(-1, 3), axis=0)
    bot = max(p[1] for p in e['lower'])
    lower = np.median(img[int(bot) + 2:int(bot) + 5, int(cx - r):int(cx + r)].reshape(-1, 3), axis=0)
    xs_all, ys_all = [p[0] for p in poly], [p[1] for p in poly]
    bx, by = min(xs_all), min(ys_all)
    geom[k] = {
        'cx': cx, 'cy': cy, 'r': r,
        'irisX': ox, 'irisY': oy, 'irisSize': size,
        'bbox': [bx, by, round(max(xs_all) - bx, 1), round(max(ys_all) - by, 1)],
        'poly': ' '.join(f'{x:g},{y:g}' for x, y in poly),
        'lidColor': '#%02x%02x%02x' % tuple(int(v) for v in upper),
        'lowerColor': '#%02x%02x%02x' % tuple(int(v) for v in lower),
        'glint': glints.get(k),
    }

clean_u8 = np.clip(clean, 0, 255).astype(np.uint8)
Image.fromarray(clean_u8).save(OUT / 'saurav-g-base.webp', quality=94, method=6)

ts = (
    '/** Generated by scripts/gemini-head/build.py from saurav-head-last.webp (720x870 image space). */\n'
    f'export const GEMINI_W = {W}\nexport const GEMINI_H = {H}\n'
    f'export const GEMINI_EYES = {json.dumps(geom, indent=2)} as const\n'
)
(ROOT / 'src/components/geminiEyes.ts').write_text(ts)


# ---- debug ---------------------------------------------------------------------
def composite(shift):
    out = Image.fromarray(clean_u8).convert('RGBA')
    for k, g in geom.items():
        clip = poly_mask(EYES[k]['upper'] + EYES[k]['lower'])
        layer = Image.new('RGBA', out.size, (0, 0, 0, 0))
        spr = Image.open(OUT / f'saurav-g-iris-{k}.png')
        layer.paste(spr, (g['irisX'] + shift[0], g['irisY'] + shift[1]), spr)
        if g['glint']:
            gl = Image.open(OUT / f'saurav-g-glint-{k}.png')
            layer.alpha_composite(gl, (g['glint']['x'], g['glint']['y']))
        la = np.array(layer)
        la[..., 3] = (la[..., 3] * clip).astype(np.uint8)
        out = Image.alpha_composite(out, Image.fromarray(la))
    return np.array(out.convert('RGB'))


rows = [(0, 0), (-8, 0), (8, 0), (0, -3), (0, 3), (-6, 2), None, 'orig']
tiles = []
for s in rows:
    im = img.astype(np.uint8) if s == 'orig' else (clean_u8 if s is None else composite(s))
    t = Image.fromarray(im).crop((198, 440, 478, 486))
    tiles.append(t.resize((t.width * 3, t.height * 3), Image.LANCZOS))
sheet = Image.new('RGB', (tiles[0].width, sum(t.height for t in tiles)))
yo = 0
for t in tiles:
    sheet.paste(t, (0, yo)); yo += t.height
for p in DBG.glob('debug-sheet*.png'):
    p.unlink()
name = DBG / f'debug-sheet-{int(time.time())}.png'
sheet.save(name)
d = np.abs(composite((0, 0)).astype(int) - img.astype(int))
print(name)
print('rest-frame diff vs original: max', d.max(), 'mean in eye boxes',
      round(float(d[440:486, 198:478].mean()), 3))
print(json.dumps({k: {kk: v for kk, v in g.items() if kk != 'poly'} for k, g in geom.items()}))
