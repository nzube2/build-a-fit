"""Create smaller mobile hair textures and a tightly cropped lip texture."""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
hair = root / 'assets/avatar-hair'
mobile = hair / 'mobile'
mobile.mkdir(exist_ok=True)
for source in hair.glob('*.webp'):
    if 'thumbnail' in source.name:
        continue
    image = Image.open(source).convert('RGBA')
    image.resize((max(1, round(image.width * .65)), max(1, round(image.height * .65))),
                 Image.Resampling.LANCZOS).save(mobile / source.name, quality=88, method=6)
Image.open(hair / 'head-outline.png').crop((486, 176, 543, 209)).save(
    hair / 'lips-original.webp', lossless=True, method=6)
from runpy import run_path
run_path(str(root / 'scripts/export-avatar-colours.py'))
