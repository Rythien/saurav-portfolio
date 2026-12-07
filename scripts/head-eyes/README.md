Regenerates the hero head eye layers from src/assets/hero/motionsites-jack-portrait.png.
Needs: python3 with opencv-python-headless, numpy, pillow.
Run from this folder (writes temp masks to cwd): python mask.py && python build.py && python assets.py
Outputs: src/assets/hero/jack-head-base.webp, iris-L.png, iris-R.png and src/components/headEyes.ts
