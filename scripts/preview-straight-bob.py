from pathlib import Path
from PIL import Image
root = Path(__file__).resolve().parents[1]
out = Image.new('RGBA', (700, 340), '#ebd4df')
for i, style in enumerate(('straight', 'bob')):
    art = Image.new('RGBA', (1024, 1536))
    for name in (style + '-back.png', 'head-outline.png', style + '-roots.png', style + '-front.png'):
        art.alpha_composite(Image.open(root / 'assets/avatar-hair' / name).convert('RGBA'))
    out.alpha_composite(art.crop((350, 0, 670, 300)), (i * 350, 20))
out.save(root / 'character-concepts/straight-bob-review.png')
