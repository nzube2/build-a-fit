"""Export lightweight picker images; the selected avatar remains interactive."""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
hair = root / 'assets/avatar-hair'
for style in ('original', 'buzz', 'curls', 'straight', 'bob', 'ponytail', 'braids', 'deep-wave', 'bouncy-unit', 'boho-braids'):
    art = Image.new('RGBA', (1024, 1536))
    paths = [hair / f'{style}-back.png', root / 'assets/avatar-dress-up/relaxed-base-medium.webp',
             hair / 'head-outline.png', hair / f'{style}-roots.png', hair / f'{style}-front.png']
    for path in paths:
        if path.exists():
            art.alpha_composite(Image.open(path).convert('RGBA'))
    tile = Image.new('RGBA', (390, 465), '#fcf0e4')
    tile.alpha_composite(art.crop((317, 7, 707, 472)))
    tile.convert('RGB').resize((156, 186), Image.Resampling.LANCZOS).save(
        hair / f'{style}-thumbnail.webp', quality=84, method=6)
