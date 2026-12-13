"""Register the approved boho cutout as a separate reusable hairstyle."""
from pathlib import Path
from runpy import run_path
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SIZE = (1024, 1536)
OUT = ROOT / 'assets/avatar-hair'
rig = run_path(str(ROOT / 'scripts/export-dress-up-sprites.py'))
source = Image.open(ROOT / 'character-concepts/boho-braids-source.png').convert('RGBA')
source.putalpha(source.getchannel('A').point(lambda a: 0 if a < 12 else min(255, round((a - 12) * 255 / 241))))
art = Image.new('RGBA', SIZE)
fitted = source.resize((532, 799), Image.Resampling.LANCZOS)
art.alpha_composite(fitted, (246, 2))
alpha = art.getchannel('A')
mask = Image.new('L', SIZE)
draw = ImageDraw.Draw(mask)
for y in range(802):
    row = alpha.crop((0, y, 1024, y + 1)).point(lambda a: 255 if a > 120 else 0).getbbox()
    if not row:
        continue
    t = max(0, min(1, (y - 205) / 115))
    inset = round(70 * t * t * (3 - 2 * t))
    if row[2] - row[0] > inset * 2:
        draw.line((row[0] + inset, y, row[2] - inset, y), fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(.7))
# Tuck the face-framing strands behind the existing head on the viewer's
# right. Only change the front/back assignment, retaining the original hair.
face_clear = Image.new('L', SIZE, 255)
face_draw = ImageDraw.Draw(face_clear)
# Trace the cheek rather than the outer ear. Braids may cover the ear,
# while the eye, cheek and jaw remain unobstructed.
cheek = ((94, 573), (115, 575), (140, 572), (160, 565),
         (180, 555), (200, 542), (216, 532))
for (top, x0), (bottom, x1) in zip(cheek, cheek[1:]):
    for y in range(top, bottom):
        t = (y - top) / (bottom - top)
        edge = round(x0 + (x1 - x0) * t)
        fade = min(1, (y - 94) / 12, (216 - y) / 12)
        face_draw.line((525, y, edge, y), fill=round(255 * (1 - fade)))
# Face and neck occlusion is handled by the renderer's head layer. Never
# punch holes in individual strands to clear the face.
neck_clear = Image.new('L', SIZE, 255)
neck_draw = ImageDraw.Draw(neck_clear)
for y in range(207, 330):
    # Taper the neck clearance into the chest locks rather than ending it
    # on a horizontal row across a braid.
    fade = min(1, (y - 207) / 15, (330 - y) / 65)
    neck_draw.line((540, y, round(565 + (y - 207) * .12), y), fill=round(255 * (1 - fade)))
front_alpha = ImageChops.multiply(alpha, mask)
front = art.copy()
front.putalpha(front_alpha)
rear_alpha = bytes(round(255 * (a - f) / (255 - f)) if f < 255 else 0
                   for a, f in zip(alpha.tobytes(), front_alpha.tobytes()))
back = art.copy()
back.putalpha(Image.frombytes('L', SIZE, rear_alpha))
for kind, sprite in [('front', front), ('back', back)]:
    sprite.save(OUT / f'boho-braids-{kind}.png')
    for size, widths in rig['BODY_WIDTHS'].items():
        rig['proportion'](sprite, widths).save(OUT / f'boho-braids-{kind}-{size}.png')
run_path(str(ROOT / 'scripts/export-hairstyle-layers.py'))['export_runtime_sprites']()
preview = Image.new('RGBA', SIZE, '#ebd4df')
upper = Image.new('RGBA', SIZE)
upper.paste(front.crop((0, 90, 1024, 280)), (0, 90))
lower = front.copy()
clear = Image.new('RGBA', (1024, 190))
lower.paste(clear, (0, 90))
for image in (back, Image.open(ROOT / 'assets/avatar-dress-up/shared-body-medium.webp'), upper,
              Image.open(OUT / 'head-outline.png'), Image.open(ROOT / 'assets/avatar-dress-up/mint-tank-medium.webp'), lower):
    preview.alpha_composite(image.convert('RGBA'))
preview.crop((220, 0, 810, 900)).save(ROOT / 'character-concepts/boho-braids-avatar-review.png')
