#!/usr/bin/env python3
"""
Preferred: InsightFace-morph Saurav (IG p02 dark-jacket / saurav-head.webp)
onto Motionsites Jack CGI head. Restores Jack sclera so headEyes.ts + iris-L/R
keep working. Writes src/assets/hero/saurav-glossy-base.webp (1450×1570).

Deps: pip install insightface onnxruntime opencv-python-headless pillow numpy
Model: download inswapper_128.onnx to /tmp/inswapper_128.onnx
Also needs /tmp/eyework/open_{L,R}.npy from scripts/head-eyes/.
"""
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
from insightface.app import FaceAnalysis
import insightface.model_zoo

ROOT = Path('/workspace/jack-3d-creator-portfolio')
JACK_FULL = ROOT / 'src/assets/hero/motionsites-jack-portrait.png'
JACK_BASE = ROOT / 'src/assets/hero/jack-head-base.webp'
SAURAV = ROOT / 'src/assets/hero/saurav-head.webp'
P02 = ROOT / 'src/assets/ig/p02_2025-10-09.jpg'
OUT = ROOT / 'src/assets/hero/saurav-glossy-base.webp'
EYEWORK = Path('/tmp/eyework')
SWAPPER = Path('/tmp/inswapper_128.onnx')


def to_bgr_white(path: Path):
    im = cv2.imread(str(path), cv2.IMREAD_UNCHANGED)
    if im.ndim == 3 and im.shape[2] == 4:
        a = im[:, :, 3:4] / 255.0
        return (im[:, :, :3] * a + 255 * (1 - a)).astype(np.uint8)
    return im


def largest_face(app, bgr):
    faces = app.get(bgr)
    if not faces:
        raise RuntimeError('no face')
    return max(faces, key=lambda f: (f.bbox[2] - f.bbox[0]) * (f.bbox[3] - f.bbox[1]))


def main():
    app = FaceAnalysis(name='buffalo_l', providers=['CPUExecutionProvider'])
    app.prepare(ctx_id=-1, det_size=(640, 640))
    swapper = insightface.model_zoo.get_model(str(SWAPPER), providers=['CPUExecutionProvider'])
    if hasattr(swapper, 'prepare'):
        swapper.prepare(ctx_id=-1)

    jack_bgr = to_bgr_white(JACK_FULL)
    jack_face = largest_face(app, jack_bgr)
    src_a = to_bgr_white(SAURAV)
    src_b = cv2.imread(str(P02))
    face_a = largest_face(app, src_a)
    face_b = largest_face(app, src_b)

    swap_a = swapper.get(jack_bgr.copy(), jack_face, face_a, paste_back=True)
    swap_b = swapper.get(jack_bgr.copy(), jack_face, face_b, paste_back=True)
    swap = cv2.addWeighted(swap_a, 0.7, swap_b, 0.3, 0)

    jack_full = cv2.imread(str(JACK_FULL), cv2.IMREAD_UNCHANGED)
    jack_base = cv2.imread(str(JACK_BASE), cv2.IMREAD_UNCHANGED)
    base_bgr, alpha, jack_raw = jack_base[:, :, :3], jack_full[:, :, 3], jack_full[:, :, :3]

    H, W = swap.shape[:2]
    face = np.zeros((H, W), np.float32)
    cv2.ellipse(face, (800, 1110), (310, 350), 0, 0, 360, 1.0, -1)
    face = cv2.GaussianBlur(face, (0, 0), 28)
    yy = np.arange(H, dtype=np.float32)[:, None]
    face *= np.clip((yy - 780) / 90.0, 0, 1)

    composed = swap.astype(np.float32) * face[..., None] + jack_raw.astype(np.float32) * (1 - face[..., None])

    full = np.zeros((H, W), np.uint8)
    for k, (x0, y0) in {'L': (460, 900), 'R': (840, 900)}.items():
        op = np.load(EYEWORK / f'open_{k}.npy').astype(np.uint8)
        full[y0:y0 + op.shape[0], x0:x0 + op.shape[1]] = np.maximum(
            full[y0:y0 + op.shape[0], x0:x0 + op.shape[1]], op * 255)
    full = cv2.dilate(full, np.ones((9, 9), np.uint8))
    for cx, cy, r in [(638, 1026, 70), (964, 1028, 68)]:
        cv2.circle(full, (cx, cy), r, 255, -1)
    eye_m = (cv2.GaussianBlur(full, (0, 0), 3.0).astype(np.float32) / 255.0)[..., None]
    composed = composed * (1 - eye_m) + base_bgr.astype(np.float32) * eye_m

    u8 = np.clip(composed, 0, 255).astype(np.uint8)
    bil = cv2.bilateralFilter(u8, 5, 25, 5)
    composed = bil.astype(np.float32) * face[..., None] * 0.35 + composed * (1 - face[..., None] * 0.35)

    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    spec = np.zeros((H, W), np.float32)
    for cx, cy, sx, sy, amp in [(760, 900, 140, 70, 0.07), (820, 1145, 48, 58, 0.10), (950, 1080, 85, 65, 0.05)]:
        spec = np.maximum(spec, amp * np.exp(-(((xx - cx) / sx) ** 2 + ((yy - cy) / sy) ** 2)))
    spec *= face * (1 - eye_m[:, :, 0])
    composed = np.clip(composed + (spec * 160)[:, :, None], 0, 255).astype(np.uint8)

    out = np.dstack([composed, alpha])
    Image.fromarray(cv2.cvtColor(out, cv2.COLOR_BGRA2RGBA)).save(OUT, 'WEBP', quality=93, method=6)
    print('wrote', OUT, OUT.stat().st_size)


if __name__ == '__main__':
    main()
