"""Export browser-sized wardrobe textures from the registered PNG originals."""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / 'assets'
WARDROBE = ROOT / 'avatar-dress-up'
HAIR = ROOT / 'avatar-hair'

sprites = [WARDROBE / f'{name}-{size}.png'
           for name in ('shared-body', 'shared-body-skin', 'mint-tank', 'suede-aviator-painted')
           for size in ('small', 'medium', 'large')]
sprites += [HAIR / name for name in ('head-outline.png', 'head-outline-skin.png')]
thumbnails = [WARDROBE / f'{name}-thumbnail.png' for name in ('mint-tank', 'suede-aviator-painted')]

for path in (*sprites, *thumbnails):
    image = Image.open(path).convert('RGBA')
    if path in thumbnails:
        image.thumbnail((360, 360), Image.Resampling.LANCZOS)
    image.save(path.with_suffix('.webp'), lossless=True, method=6, exact=True)
