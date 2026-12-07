#!/usr/bin/env python3
"""
Saurav identity → Jack Motionsites CGI head (preferred approach).
Keeps Jack eye sockets / headEyes geometry / iris layers.
"""
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

ROOT = Path('/workspace/jack-3d-creator-portfolio')
JACK_BASE = ROOT / 'src/assets/hero/jack-head-base.webp'
JACK_FULL = ROOT / 'src/assets/hero/motionsites-jack-portrait.png'
SAURAV = ROOT / 'src/assets/hero/saurav-head.webp'
OUT = ROOT / 'src/assets/hero/saurav-glossy-base.webp'
EYEWORK = Path('/tmp/eyework')
HEAD_W, HEAD_H = 1450, 1570
JACK_L, JACK_R = (637.5, 1025.5), (964.5, 1027.5)
SAU_L, SAU_R = (229.5, 333.0), (319.6, 308.0)


def load_rgba(p):
    im = cv2.imread(str(p), cv2.IMREAD_UNCHANGED)
    if im.shape[2] == 3:
        im = np.dstack([im, np.full(im.shape[:2], 255, np.uint8)])
    return im


def similarity_from_eyes(src_l, src_r, dst_l, dst_r):
    s = np.array([src_l, src_r], np.float64)
    d = np.array([dst_l, dst_r], np.float64)
    s_c, d_c = s.mean(0), d.mean(0)
    sv, dv = s[1] - s[0], d[1] - d[0]
    scale = np.linalg.norm(dv) / (np.linalg.norm(sv) + 1e-9)
    ang = np.arctan2(dv[1], dv[0]) - np.arctan2(sv[1], sv[0])
    ca, sa = np.cos(ang), np.sin(ang)
    R = scale * np.array([[ca, -sa], [sa, ca]])
    t = d_c - R @ s_c
    M = np.zeros((2, 3), np.float64)
    M[:, :2] = R
    M[:, 2] = t
    return M


def load_eye_opening(H, W):
    full = np.zeros((H, W), np.uint8)
    for k, (x0, y0) in {'L': (460, 900), 'R': (840, 900)}.items():
        p = EYEWORK / f'open_{k}.npy'
        if p.exists():
            op = np.load(p).astype(np.uint8)
            full[y0:y0 + op.shape[0], x0:x0 + op.shape[1]] = np.maximum(
                full[y0:y0 + op.shape[0], x0:x0 + op.shape[1]], op * 255)
    return full


def main():
    jack = load_rgba(JACK_BASE)
    sau = load_rgba(SAURAV)
    H, W = HEAD_H, HEAD_W
    jack_bgr, jack_a = jack[:, :, :3].copy(), jack[:, :, 3]
    sau_bgr, sau_a = sau[:, :, :3], sau[:, :, 3]

    # Weak frontalize: pull far side toward nose
    sh, sw = sau_bgr.shape[:2]
    nose_x = 274.0
    map_x = np.tile(np.arange(sw, dtype=np.float32), (sh, 1))
    map_y = np.tile(np.arange(sh, dtype=np.float32)[:, None], (1, sw))
    left = map_x < nose_x
    map_x2 = map_x.copy()
    map_x2[left] = nose_x - (nose_x - map_x[left]) * 0.78
    sau_bgr = cv2.remap(sau_bgr, map_x2, map_y, cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)
    sau_a = cv2.remap(sau_a, map_x2, map_y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    sau_l = (nose_x - (nose_x - SAU_L[0]) * 0.78, SAU_L[1])
    sau_r = SAU_R

    M = similarity_from_eyes(sau_l, sau_r, JACK_L, JACK_R)
    warped = cv2.warpAffine(sau_bgr, M, (W, H), flags=cv2.INTER_LANCZOS4)
    warped_a = cv2.warpAffine(sau_a, M, (W, H), flags=cv2.INTER_LINEAR)

    # --- masks ---
    face = np.zeros((H, W), np.float32)
    cv2.ellipse(face, (800, 1140), (270, 310), 0, 0, 360, 1.0, -1)
    face = cv2.GaussianBlur(face, (0, 0), 40)
    face = np.clip(face * 1.2, 0, 1)
    # exclude eyes generously (Jack sclera + lids)
    eyes = np.zeros((H, W), np.float32)
    for (cx, cy) in (JACK_L, JACK_R):
        cv2.ellipse(eyes, (int(cx), int(cy)), (110, 85), 0, 0, 360, 1.0, -1)
    eyes = cv2.GaussianBlur(eyes, (0, 0), 16)
    # exclude glasses-temple zones near Jack temples lightly
    face *= (1.0 - eyes * 0.98)
    yy = np.arange(H, dtype=np.float32)[:, None]
    face *= np.clip((yy - 800) / 70.0, 0, 1)   # hairline to Jack
    face *= np.clip((1400 - yy) / 80.0, 0, 1)
    face *= warped_a.astype(np.float32) / 255.0

    # Identity strength: stronger on lower face (mustache/goatee/mouth), medium mid, light forehead
    strength = np.zeros((H, W), np.float32)
    cv2.ellipse(strength, (800, 1280), (170, 150), 0, 0, 360, 1.0, -1)  # beard zone
    cv2.ellipse(strength, (800, 1160), (140, 100), 0, 0, 360, 0.75, -1)  # nose/cheeks
    cv2.ellipse(strength, (800, 1000), (200, 120), 0, 0, 360, 0.45, -1)  # brow/forehead
    strength = cv2.GaussianBlur(strength, (0, 0), 25)
    blend = np.clip(face * (0.35 + 0.65 * strength), 0, 1)

    # Color-match warped Saurav toward Jack CGI in LAB (partial) so it doesn't look pasted
    s_lab = cv2.cvtColor(warped, cv2.COLOR_BGR2LAB).astype(np.float32)
    j_lab = cv2.cvtColor(jack_bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
    m = blend > 0.25
    matched = warped.copy().astype(np.float32)
    if m.sum() > 200:
        out_lab = s_lab.copy()
        for c in range(3):
            ms, ss = s_lab[:, :, c][m].mean(), s_lab[:, :, c][m].std() + 1e-6
            mr, sr = j_lab[:, :, c][m].mean(), j_lab[:, :, c][m].std() + 1e-6
            # Pull toward Jack CGI finish while keeping Saurav hue/value identity
            gain = 0.4 * (sr / ss) + 0.6
            bias = 0.4 * (mr - ms * gain)
            out_lab[:, :, c] = np.clip(s_lab[:, :, c] * gain + bias, 0, 255)
        matched = cv2.cvtColor(out_lab.astype(np.uint8), cv2.COLOR_LAB2BGR).astype(np.float32)

    # Smooth matched to CGI (bilateral) before blend
    matched_u8 = matched.astype(np.uint8)
    matched_u8 = cv2.bilateralFilter(matched_u8, 9, 50, 9)
    matched_u8 = cv2.bilateralFilter(matched_u8, 7, 40, 7)
    matched = matched_u8.astype(np.float32)

    # Also darken Jack freckled skin toward Saurav midtone in face oval (identity skin)
    jack_f = jack_bgr.astype(np.float32)
    if m.sum() > 200:
        # shift Jack L channel toward Saurav mean slightly across full face
        jL = j_lab[:, :, 0]
        sL = s_lab[:, :, 0]
        target = 0.55 * jL + 0.45 * (sL[m].mean() + (jL - jL[m].mean()))
        skin_shift = face.copy()
        # don't shift inside eyes
        skin_shift *= (1.0 - eyes)
        j_lab2 = j_lab.copy()
        j_lab2[:, :, 0] = np.clip(jL * (1 - skin_shift * 0.5) + target * (skin_shift * 0.5), 0, 255)
        # slightly more red/yellow like Saurav
        j_lab2[:, :, 1] = np.clip(j_lab2[:, :, 1] + skin_shift * 2, 0, 255)
        j_lab2[:, :, 2] = np.clip(j_lab2[:, :, 2] + skin_shift * 4, 0, 255)
        jack_f = cv2.cvtColor(j_lab2.astype(np.uint8), cv2.COLOR_LAB2BGR).astype(np.float32)

    composed = jack_f * (1 - blend[..., None]) + matched * blend[..., None]

    # Facial hair boost: dark pixels from warped in beard+brow bands
    gray = cv2.cvtColor(warped, cv2.COLOR_BGR2GRAY)
    hair = ((gray < 80) & (face > 0.2)).astype(np.float32)
    band = np.zeros((H, W), np.float32)
    cv2.ellipse(band, (800, 1285), (155, 125), 0, 0, 360, 1.0, -1)
    cv2.ellipse(band, (640, 955), (115, 32), -6, 0, 360, 0.9, -1)
    cv2.ellipse(band, (970, 955), (115, 32), 6, 0, 360, 0.9, -1)
    hair = cv2.GaussianBlur(hair * band, (0, 0), 2.0)
    composed = composed * (1 - hair[..., None] * 0.9) + warped.astype(np.float32) * (hair[..., None] * 0.9)

    composed = np.clip(composed, 0, 255).astype(np.uint8)

    # Restore Jack sclera openings EXACTLY
    eye_open = load_eye_opening(H, W)
    if eye_open.max() > 0:
        eye_m = (cv2.GaussianBlur(eye_open, (0, 0), 2.0).astype(np.float32) / 255.0)[..., None]
        composed = np.clip(jack_bgr.astype(np.float32) * eye_m + composed.astype(np.float32) * (1 - eye_m), 0, 255).astype(np.uint8)

    # Light Motionsites sheen (subtle — Jack already glossy; don't orange-blow)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    spec = np.zeros((H, W), np.float32)
    for cx, cy, sx, sy, amp in [
        (760, 900, 140, 70, 0.08),
        (820, 1140, 45, 55, 0.12),
        (950, 1080, 80, 60, 0.06),
    ]:
        spec = np.maximum(spec, amp * np.exp(-(((xx - cx) / sx) ** 2 + ((yy - cy) / sy) ** 2)))
    spec *= face * (1 - eyes)
    composed = np.clip(composed.astype(np.float32) + (spec * 180)[:, :, None], 0, 255).astype(np.uint8)

    out = np.dstack([composed, jack_a])
    Image.fromarray(cv2.cvtColor(out, cv2.COLOR_BGRA2RGBA)).save(OUT, 'WEBP', quality=92, method=6)
    print('wrote', OUT, OUT.stat().st_size)

    # Restore original Jack headEyes + irises (geometry unchanged)
    # (caller / separate step copies jack irises back if overwritten)

    prev = Image.fromarray(cv2.cvtColor(out, cv2.COLOR_BGRA2RGBA))
    for k, pos in [('L', (574, 962)), ('R', (902, 966))]:
        prev.alpha_composite(Image.open(ROOT / f'src/assets/hero/iris-{k}.png').convert('RGBA'), pos)
    bg = Image.new('RGBA', prev.size, (14, 12, 10, 255))
    bg.alpha_composite(prev)
    bg.convert('RGB').save('/tmp/saurav_swap_preview.png')
    bg.convert('RGB').crop((450, 750, 1150, 1450)).save('/tmp/saurav_swap_face.png')
    diff = np.abs(composed.astype(np.float32) - jack_bgr.astype(np.float32)).mean(2)
    print('diff', float(diff[850:1400, 500:1100].mean()), 'pct>15', float((diff[850:1400, 500:1100] > 15).mean()))
    print('blend mean', float(blend.mean()))


if __name__ == '__main__':
    main()
