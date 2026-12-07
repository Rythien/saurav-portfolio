#!/usr/bin/env python3
"""
Alt approach (high quality): Motionsites glossy CGI grade of Saurav head
from IG p02 dark-jacket cutout, with tracking eye sockets.

- Remove amber lenses + gold frames
- Jack-style sclera fill + synthesized glossy irises
- Strong plastic CGI grade (bilateral + Jack pore transfer + specular)
- Writes saurav-glossy-base.webp, iris-L/R.png, headEyes.ts
"""
from pathlib import Path
import json
import cv2
import numpy as np
from PIL import Image

ROOT = Path('/workspace/jack-3d-creator-portfolio')
SRC_CUT = ROOT / 'src/assets/hero/saurav-head.webp'
SRC_JPG = ROOT / 'src/assets/ig/p02_2025-10-09.jpg'
JACK_FULL = ROOT / 'src/assets/hero/motionsites-jack-portrait.png'
OUT_BASE = ROOT / 'src/assets/hero/saurav-glossy-base.webp'
OUT_TS = ROOT / 'src/components/headEyes.ts'
IRIS_DIR = ROOT / 'src/assets/hero'

# On saurav-head.webp (782×918)
LENSES = {
    'L': dict(cx=229.5, cy=343.4, rx=39.0, ry=37.0, rot=0.0),
    'R': dict(cx=319.6, cy=317.9, rx=55.0, ry=35.0, rot=-4.0),
}
EYE_CTR = {'L': (229.5, 333.0), 'R': (319.6, 308.0)}
SCALE = 2.0
CROP = (150, 100, 380, 370)  # same as make_head.py


def high_quality_cutout(scale: float) -> np.ndarray:
    """Rebuild cutout from JPG at higher fidelity using existing alpha as guide."""
    cut = cv2.imread(str(SRC_CUT), cv2.IMREAD_UNCHANGED)
    jpg = cv2.imread(str(SRC_JPG), cv2.IMREAD_COLOR)
    x0, y0, x1, y1 = CROP
    face = jpg[y0:y1, x0:x1]
    # resize jpg crop to cut size then to target
    face = cv2.resize(face, (cut.shape[1], cut.shape[0]), interpolation=cv2.INTER_LANCZOS4)
    a = cut[:, :, 3]
    rgba = np.dstack([face, a])
    nh, nw = int(round(rgba.shape[0] * scale)), int(round(rgba.shape[1] * scale))
    rgb = cv2.resize(rgba[:, :, :3], (nw, nh), interpolation=cv2.INTER_LANCZOS4)
    aa = cv2.resize(a, (nw, nh), interpolation=cv2.INTER_LINEAR)
    return np.dstack([rgb, aa])


def ellipse_mask(shape, cx, cy, rx, ry, rot, grow=1.0):
    m = np.zeros(shape[:2], np.uint8)
    cv2.ellipse(m, (int(cx), int(cy)), (max(1, int(rx * grow)), max(1, int(ry * grow))), rot, 0, 360, 255, -1)
    return m


def remove_glasses(bgr, alpha, scale):
    """Inpaint lenses + gold frames so face is bare for CGI eyes."""
    H, W = bgr.shape[:2]
    kill = np.zeros((H, W), np.uint8)
    for lens in LENSES.values():
        cx, cy = lens['cx'] * scale, lens['cy'] * scale
        rx, ry = lens['rx'] * scale, lens['ry'] * scale
        # lens interior
        kill = cv2.bitwise_or(kill, ellipse_mask((H, W), cx, cy, rx, ry, lens['rot'], 1.05))
        # frame ring
        outer = ellipse_mask((H, W), cx, cy, rx, ry, lens['rot'], 1.22)
        inner = ellipse_mask((H, W), cx, cy, rx, ry, lens['rot'], 0.88)
        kill = cv2.bitwise_or(kill, cv2.subtract(outer, inner))
    # bridge between lenses
    lx, ly = LENSES['L']['cx'] * scale, LENSES['L']['cy'] * scale
    rx, ry = LENSES['R']['cx'] * scale, LENSES['R']['cy'] * scale
    cv2.line(kill, (int(lx), int(ly - 8)), (int(rx), int(ry - 6)), 255, thickness=int(10 * scale / 2))
    # temples: thin gold arms — color detect near eye line
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    # gold/brass: H~15-35, decent S,V
    gold = cv2.inRange(hsv, (8, 60, 70), (40, 255, 255))
    # only near eye band
    band = np.zeros((H, W), np.uint8)
    y0, y1 = int(280 * scale), int(400 * scale)
    band[y0:y1, :] = 255
    gold = cv2.bitwise_and(gold, band)
    gold = cv2.bitwise_and(gold, (alpha > 200).astype(np.uint8) * 255)
    kill = cv2.bitwise_or(kill, gold)
    kill = cv2.dilate(kill, np.ones((3, 3), np.uint8))
    kill = cv2.bitwise_and(kill, (alpha > 180).astype(np.uint8) * 255)
    out = cv2.inpaint(bgr, kill, 5, cv2.INPAINT_TELEA)
    out = cv2.inpaint(out, kill, 3, cv2.INPAINT_NS)
    return out, kill


def cut_sclera_sockets(bgr, scale):
    """Carve Jack-quality sclera openings; return image + eye meta."""
    H, W = bgr.shape[:2]
    out = bgr.astype(np.float32)
    meta = {}
    for k, lens in LENSES.items():
        cx, cy = EYE_CTR[k][0] * scale, EYE_CTR[k][1] * scale
        # opening slightly smaller than old lens, more eye-shaped
        rx = lens['rx'] * scale * 0.95
        ry = lens['ry'] * scale * 0.78
        rot = lens['rot']
        hard = ellipse_mask((H, W), cx, cy, rx, ry, rot, 1.0)
        soft = cv2.GaussianBlur(hard, (0, 0), 2.0).astype(np.float32) / 255.0

        # skin sample outside opening for lids
        ring = cv2.subtract(
            ellipse_mask((H, W), cx, cy, rx, ry, rot, 1.35),
            ellipse_mask((H, W), cx, cy, rx, ry, rot, 1.05),
        )
        gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
        sel = (ring > 0) & (gray > 35) & (gray < 210)
        skin = np.median(bgr[sel], 0).astype(np.float32) if sel.sum() > 20 else np.array([80.0, 110.0, 150.0])

        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        # rotate coords for elliptical shading
        ang = np.deg2rad(rot)
        dx, dy = xx - cx, yy - cy
        xr = dx * np.cos(ang) + dy * np.sin(ang)
        yr = -dx * np.sin(ang) + dy * np.cos(ang)
        nx, ny = xr / (rx + 1e-6), yr / (ry + 1e-6)
        sph = np.clip(1.0 - 0.28 * (nx * nx + ny * ny), 0.6, 1.0)
        top = np.exp(-np.clip((yr + ry * 0.9) / (ry * 0.5), 0, 10))
        shade = sph * (1.0 - 0.48 * top)
        # warm sclera like Jack
        base = np.array([218.0, 228.0, 238.0])  # BGR
        sclera = base * shade[..., None] + skin * 0.06
        gl = np.exp(-(((xr - rx * 0.3) / (rx * 0.28)) ** 2 + ((yr + ry * 0.15) / (ry * 0.25)) ** 2))
        sclera = sclera + gl[..., None] * 35.0

        mf = soft[..., None]
        out = out * (1 - mf) + np.clip(sclera, 0, 255) * mf

        # polygon
        cnts, _ = cv2.findContours(hard, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        cnt = max(cnts, key=cv2.contourArea)
        approx = cv2.approxPolyDP(cnt, 1.0, True)[:, 0, :].tolist()
        bx, by, bw, bh = [int(v) for v in cv2.boundingRect(cnt)]
        # lid colors
        band = bgr[max(0, by - 30):max(1, by - 10), bx + bw // 5:bx + 4 * bw // 5]
        lid = np.median(band.reshape(-1, 3), 0)[::-1] if band.size else skin[::-1]
        lowb = bgr[min(H - 1, by + bh + 6):min(H, by + bh + 18), bx + bw // 4:bx + 3 * bw // 4]
        lower = np.median(lowb.reshape(-1, 3), 0)[::-1] if lowb.size else lid
        r = float(min(rx, ry) * 0.70)
        meta[k] = dict(
            cx=float(cx), cy=float(cy), r=r,
            bbox=[bx, by, bw, bh], poly=approx,
            lidColor='#%02x%02x%02x' % tuple(int(np.clip(v, 0, 255)) for v in lid),
            lowerColor='#%02x%02x%02x' % tuple(int(np.clip(v, 0, 255)) for v in lower),
        )
    return np.clip(out, 0, 255).astype(np.uint8), meta


def jack_pore_layer(shape):
    """Extract high-frequency pore/noise from Jack face, resize to target."""
    jack = cv2.imread(str(JACK_FULL), cv2.IMREAD_COLOR)
    face = jack[780:1400, 480:1150]
    blur = cv2.GaussianBlur(face, (0, 0), 2.5)
    high = face.astype(np.float32) - blur.astype(np.float32)
    # tile/resize to target
    H, W = shape[:2]
    high = cv2.resize(high, (W, H), interpolation=cv2.INTER_LINEAR)
    return high


def glossy_cgi(bgr, alpha):
    a = alpha.astype(np.float32) / 255.0
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY).astype(np.float32)
    skin = ((a > 0.55) & (gray > 40) & (gray < 205)).astype(np.float32)
    skin = cv2.GaussianBlur(skin, (0, 0), 4)

    # heavy bilateral → plastic smooth
    sm = bgr.copy()
    for d, sc, ss in [(11, 70, 11), (9, 55, 9), (7, 40, 7)]:
        bil = cv2.bilateralFilter(sm, d, sc, ss)
        m = skin[..., None]
        sm = (bil * m + sm * (1 - m)).astype(np.uint8)

    # add Jack pore highpass lightly
    pores = jack_pore_layer(bgr.shape)
    smf = sm.astype(np.float32) + pores * (0.35 * skin[..., None])
    smf = np.clip(smf, 0, 255)

    # specular
    H, W = bgr.shape[:2]
    ys, xs = np.where(a > 0.5)
    fcx, fcy = float(xs.mean()), float(ys.mean()) * 0.82
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    spec = np.zeros((H, W), np.float32)
    for cx, cy, sx, sy, amp in [
        (fcx - 20, fcy - 90, W * 0.14, H * 0.07, 0.22),
        (fcx + 15, fcy + 35, W * 0.035, H * 0.045, 0.28),
        (fcx - 55, fcy + 15, W * 0.07, H * 0.05, 0.10),
        (fcx + 70, fcy + 5, W * 0.08, H * 0.055, 0.14),
        (fcx, fcy - 10, W * 0.03, H * 0.06, 0.08),
    ]:
        spec = np.maximum(spec, amp * np.exp(-(((xx - cx) / max(sx, 1)) ** 2 + ((yy - cy) / max(sy, 1)) ** 2)))
    spec *= skin * a
    out = smf + (spec * 240)[:, :, None]

    # warm CGI grade — restrained
    lab = cv2.cvtColor(np.clip(out, 0, 255).astype(np.uint8), cv2.COLOR_BGR2LAB).astype(np.float32)
    lab[:, :, 0] = np.clip((lab[:, :, 0] - 128) * (1 + 0.08 * skin) + 128, 0, 255)
    lab[:, :, 2] = np.clip(lab[:, :, 2] + skin * 5, 0, 255)
    out = cv2.cvtColor(lab.astype(np.uint8), cv2.COLOR_LAB2BGR).astype(np.float32)

    # hair crisp
    hair = ((gray < 48) & (a > 0.5)).astype(np.float32)
    hair = cv2.GaussianBlur(hair, (0, 0), 2)
    sharp = cv2.addWeighted(np.clip(out, 0, 255).astype(np.uint8), 1.4,
                            cv2.GaussianBlur(np.clip(out, 0, 255).astype(np.uint8), (0, 0), 1.1), -0.4, 0)
    out = sharp.astype(np.float32) * hair[..., None] + out * (1 - hair[..., None])
    return np.clip(out, 0, 255).astype(np.uint8)


def make_iris(size, seed=0.0):
    s = size
    yy, xx = np.mgrid[0:s, 0:s].astype(np.float32)
    cx = cy = (s - 1) / 2.0
    r = s * 0.48
    d = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
    alpha = np.clip((r + 0.5 - d) / 1.2, 0, 1)
    pupil_r, iris_r = r * 0.34, r * 0.98
    t = np.clip((d - pupil_r) / (iris_r - pupil_r + 1e-6), 0, 1)
    inner = np.array([18, 32, 50], np.float32)
    mid = np.array([32, 68, 115], np.float32)
    outer = np.array([22, 42, 70], np.float32)
    mix = np.clip(t / 0.55, 0, 1)
    col = inner * (1 - mix[..., None]) + mid * mix[..., None]
    mix2 = np.clip((t - 0.55) / 0.45, 0, 1)
    col = col * (1 - mix2[..., None]) + outer * mix2[..., None]
    col[d < pupil_r] = (1, 1, 3)
    ang = np.arctan2(yy - cy, xx - cx)
    fiber = 0.5 + 0.5 * np.sin(ang * 30 + seed + d * 0.12)
    col = col * (0.87 + 0.15 * fiber[..., None])
    hx, hy = cx + r * 0.28, cy - r * 0.32
    gl = np.exp(-(((xx - hx) / (r * 0.15)) ** 2 + ((yy - hy) / (r * 0.11)) ** 2))
    col = col + gl[..., None] * np.array([245, 248, 255])
    rgba = np.dstack([np.clip(col[:, :, ::-1], 0, 255), alpha * 255]).astype(np.uint8)  # RGB
    return rgba


def main():
    rgba = high_quality_cutout(SCALE)
    H, W = rgba.shape[:2]
    print('canvas', W, H)
    bgr, alpha = rgba[:, :, :3], rgba[:, :, 3]

    bare, kill = remove_glasses(bgr, alpha, SCALE)
    cv2.imwrite('/tmp/sau_noglasses.png', bare)
    cv2.imwrite('/tmp/sau_kill.png', kill)

    scleraed, meta = cut_sclera_sockets(bare, SCALE)
    glossed = glossy_cgi(scleraed, alpha)

    out = np.dstack([glossed, alpha])
    Image.fromarray(cv2.cvtColor(out, cv2.COLOR_BGRA2RGBA)).save(OUT_BASE, 'WEBP', quality=93, method=6)
    print('wrote', OUT_BASE, OUT_BASE.stat().st_size)

    eyes_ts = {}
    for k in ('L', 'R'):
        r = meta[k]['r']
        size = int(np.ceil(r)) * 2 + 8
        iris = make_iris(size, seed=0.0 if k == 'L' else 1.8)
        Image.fromarray(iris).save(IRIS_DIR / f'iris-{k}.png', optimize=True)
        cx, cy = meta[k]['cx'], meta[k]['cy']
        ix0, iy0 = int(round(cx - size / 2)), int(round(cy - size / 2))
        eyes_ts[k] = {
            'cx': round(cx, 1), 'cy': round(cy, 1), 'r': round(r, 1),
            'irisX': ix0, 'irisY': iy0, 'irisSize': size,
            'bbox': meta[k]['bbox'],
            'poly': ' '.join(f'{x},{y}' for x, y in meta[k]['poly']),
            'lidColor': meta[k]['lidColor'],
            'lowerColor': meta[k]['lowerColor'],
        }
        print(k, eyes_ts[k])

    OUT_TS.write_text(
        f'/** Generated by scripts/saurav-head/build_glossy_eyes.py from IG p02 / saurav-head.webp */\n'
        f'export const HEAD_W = {W}\nexport const HEAD_H = {H}\n'
        f'export const EYES = {json.dumps(eyes_ts, indent=2)} as const\n'
    )
    print('wrote', OUT_TS)

    # clipped preview (simulate SVG clip)
    prev = glossed.copy()
    for k, e in eyes_ts.items():
        iris = cv2.imread(str(IRIS_DIR / f'iris-{k}.png'), cv2.IMREAD_UNCHANGED)
        ix, iy, sz = e['irisX'], e['irisY'], e['irisSize']
        # clip mask from poly
        clip = np.zeros((H, W), np.uint8)
        pts = np.array(meta[k]['poly'], np.int32)
        cv2.fillPoly(clip, [pts], 255)
        # place iris
        ih, iw = iris.shape[:2]
        x1, y1 = max(0, ix), max(0, iy)
        x2, y2 = min(W, ix + iw), min(H, iy + ih)
        ir = iris[y1 - iy:y2 - iy, x1 - ix:x2 - ix]
        region = prev[y1:y2, x1:x2].astype(np.float32)
        a = (ir[:, :, 3:4].astype(np.float32) / 255.0) * (clip[y1:y2, x1:x2].astype(np.float32) / 255.0)[..., None]
        rgb = ir[:, :, 2::-1].astype(np.float32)  # BGR
        prev[y1:y2, x1:x2] = np.clip(region * (1 - a) + rgb * a, 0, 255).astype(np.uint8)

    bg = np.full_like(prev, 14)
    af = (alpha.astype(np.float32) / 255.0)[..., None]
    comp = (prev.astype(np.float32) * af + bg * (1 - af)).astype(np.uint8)
    cv2.imwrite('/tmp/saurav_glossy_final_preview.png', comp)
    cv2.imwrite('/tmp/saurav_glossy_final_face.png', comp[int(H*0.1):int(H*0.7), int(W*0.12):int(W*0.72)])
    cv2.imwrite('/tmp/saurav_glossy_base_eyes.png', glossed[int(280*SCALE):int(420*SCALE), int(170*SCALE):int(400*SCALE)])
    print('preview ok')


if __name__ == '__main__':
    main()
