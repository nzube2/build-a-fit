from pathlib import Path
from PIL import Image
root = Path(__file__).resolve().parents[1]
hair = root / 'assets/avatar-hair'
front = Image.open(hair / 'boho-braids-front.png').convert('RGBA')
upper = Image.new('RGBA', front.size)
upper.paste(front.crop((0, 120, 1024, 270)), (0, 120))
front.paste(Image.new('RGBA', (1024, 150)), (0, 120))
preview = Image.new('RGBA', front.size, '#ebd4df')
for layer in (Image.open(hair / 'boho-braids-back.png'),
              Image.open(root / 'assets/avatar-dress-up/shared-body-medium.webp'), upper,
              Image.open(hair / 'head-outline.png'),
              Image.open(root / 'assets/avatar-dress-up/mint-tank-medium.webp'), front):
    preview.alpha_composite(layer.convert('RGBA'))
preview.crop((220, 0, 810, 900)).save(root / 'character-concepts/boho-braids-avatar-review.png')
