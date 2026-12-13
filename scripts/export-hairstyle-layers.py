"""Export clean, aligned hair cutouts without changing the approved source art."""
from pathlib import Path
import json
from math import pi, sin
from PIL import Image, ImageChops, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
APPROVED = ROOT / 'assets/avatar-approved'
OUTPUT = ROOT / 'assets/avatar-hair'
STYLES = ('original', 'buzz', 'curls', 'straight', 'bob', 'ponytail', 'braids')
WAVE_STYLES = ('deep-wave', 'bouncy-unit', 'boho-braids')
SIZE = (1024, 1536)

# Tight contours around the actual strands of the existing approved hair sprites.
FRONT_HAIR = {
    # The original curl panel was drawn on a charcoal tee. Follow each last
    # curl separately to exclude the flat fabric caught below the strands.
    'curls': [(0, 0), (1024, 0), (1024, 252), (675, 252), (648, 258),
              (632, 264), (620, 268), (609, 272), (602, 277), (595, 279),
              (589, 278), (584, 275), (579, 276), (573, 274), (569, 270),
              (564, 270), (560, 266), (558, 260), (550, 252), (478, 252),
              (469, 261), (467, 268), (463, 274), (458, 277), (453, 278),
              (448, 276), (443, 275), (439, 278), (432, 279), (426, 278),
              (420, 275), (416, 271), (409, 269), (401, 264), (389, 259),
              (373, 253), (350, 252), (0, 252)],
    'straight': [(300, 0), (710, 0), (710, 278), (619, 278), (625, 300),
                 (629, 323), (636, 350), (642, 375), (645, 402), (647, 466),
                 (373, 466), (373, 418), (375, 389), (381, 365), (388, 340),
                 (397, 320), (407, 278), (300, 278)],
    'braids': [(350, 0), (660, 0), (660, 282), (612, 282), (619, 310),
               (628, 331), (632, 355), (637, 393), (638, 466), (369, 466),
               (372, 410), (377, 355), (384, 329), (395, 298), (400, 282), (350, 282)],
    'ponytail': [(400, 0), (700, 0), (700, 263), (660, 263), (659, 278),
                 (655, 290), (657, 299), (663, 308), (652, 321), (643, 331),
                 (640, 343), (637, 358), (628, 370), (619, 379), (608, 379),
                 (597, 373), (585, 358), (577, 351), (573, 337), (578, 323),
                 (587, 302), (588, 289), (583, 279), (575, 274), (550, 263), (400, 263)],
}

# Only close gaps in the narrow centre part. The forehead and intentional
# scalp patterns, including the twist and knotless braid sections, stay open.
PARTS = {
    'curls': [(509, 20), (514, 17), (518, 23), (519, 47), (524, 65), (508, 68), (509, 39)],
    'straight': [(508, 20), (512, 18), (514, 23), (514, 40), (520, 57), (504, 61), (508, 40)],
    'bob': [(512, 21), (517, 20), (519, 42), (523, 48), (514, 53), (505, 51), (510, 42)],
    'braids': [(509, 20), (514, 19), (517, 44), (516, 63), (507, 66), (509, 42)],
}


def matte(points):
    mask = Image.new('L', (SIZE[0] * 2, SIZE[1] * 2))
    ImageDraw.Draw(mask).polygon([(x * 2, y * 2) for x, y in points], fill=255)
    return mask.resize(SIZE, Image.Resampling.LANCZOS)


def clean_cutout(layer, points):
    if points:
        layer.putalpha(ImageChops.multiply(layer.getchannel('A'), matte(points)))
    bounds = layer.getbbox()
    if not bounds:
        return layer
    cropped = layer.crop(bounds)
    originals = cropped.copy().load()
    output = cropped.load()
    for y in range(cropped.height):
        for x in range(cropped.width):
            r, g, b, alpha = originals[x, y]
            if alpha < 10:
                output[x, y] = (0, 0, 0, 0)
                continue
            # Replace pale paper contamination on the antialiased edge with
            # a colour from the nearest solid strand, preserving edge alpha.
            if alpha >= 238 or r < 88 or r - g > 29:
                continue
            for dx, dy in ((-2, 0), (2, 0), (0, -2), (0, 2), (-3, -1), (3, -1)):
                sx, sy = x + dx, y + dy
                if 0 <= sx < cropped.width and 0 <= sy < cropped.height:
                    sr, sg, sb, sa = originals[sx, sy]
                    if sa >= 235 and sr < 83:
                        output[x, y] = (sr, sg, sb, alpha)
                        break
    result = Image.new('RGBA', SIZE)
    result.paste(cropped, bounds[:2])
    return result


def clean_roots(layer, style):
    points = PARTS.get(style)
    if not points:
        return layer
    mask = matte(points)
    part = Image.new('RGBA', SIZE)
    for y in range(16, 69):
        shade = min(1, max(0, (y - 20) / 38))
        colour = (round(112 + 52 * shade), round(62 + 32 * shade), round(34 + 17 * shade))
        part.paste((*colour, 255), (499, y, 526, y + 1))
    part.putalpha(mask)
    return Image.alpha_composite(part, layer)


def fit_centre_part_hairline(front):
    """Lap existing strands over the forehead using their original colours."""
    patch = Image.new('RGBA', SIZE)
    pixels = front.load()
    for x in range(445, 580):
        if 509 <= x <= 516:
            continue  # Retain the narrow centre part.
        edge = next((y for y in range(110, 48, -1) if pixels[x, y][3] > 225), None)
        if edge is None:
            continue
        depth = 3 if abs(x - 512) < 52 else 2
        for step in range(1, depth + 1):
            r, g, b, _ = pixels[x, edge - 2 + step % 2]
            patch.putpixel((x, edge + step), (r, g, b, 210 if step < depth else 100))
    return Image.alpha_composite(front, patch)


def fill_ponytail_gap(front):
    # Carry the swept side strands over the small wedge between the crown
    # and ponytail. Reuse the nearby ponytail shading instead of flat colour.
    rear = Image.open(APPROVED / 'ponytail-back.png').convert('RGBA')
    gap = matte([(568, 69), (575, 74), (582, 85), (587, 98), (589, 113),
                 (584, 118), (579, 108), (578, 98), (573, 87)])
    patch = Image.new('RGBA', SIZE)
    for y in range(68, 120):
        for x in range(567, 591):
            alpha = gap.getpixel((x, y))
            if alpha:
                r, g, b, sample_alpha = rear.getpixel((x + 12, y))
                patch.putpixel((x, y), (r, g, b, alpha) if sample_alpha > 200 and r < 130
                               else (48, 33, 28, alpha))
    return Image.alpha_composite(front, patch)


def clean_neck_outline():
    """Remove pale matte pixels left along the jaw and neck cutout."""
    original = Image.open(APPROVED / 'head.png').convert('RGBA')
    output = original.copy()
    source = original.load()
    target = output.load()
    for y in range(174, 262):
        for x in range(434, 591):
            r, g, b, alpha = source[x, y]
            if not alpha or r < 62 or r - g >= 24 or g - b >= 25:
                continue
            outward = -1 if x < 512 else 1
            if any(source[x + outward * step, y][3] < 105 for step in range(1, 6)):
                target[x, y] = (54, 31, 24, alpha)
    output.save(OUTPUT / 'head-edge.png')
    from runpy import run_path
    outline = run_path(str(Path(__file__).with_name('avatar-outline.py')))
    tint = Image.open(APPROVED / 'head-skin.png').convert('RGBA')
    refined, refined_tint = outline['refine_outline'](output, tint, outline['neck_outline_strength'])
    refined.save(OUTPUT / 'head-outline.png')
    refined_tint.save(OUTPUT / 'head-outline-skin.png')
    temples = ImageChops.lighter(
        matte([(434, 96), (455, 92), (451, 102), (447, 116), (446, 132), (443, 140), (432, 124)]),
        matte([(566, 93), (587, 95), (592, 123), (582, 140), (575, 131), (575, 115), (570, 103)]),
    )
    edge = output.copy()
    edge.putalpha(ImageChops.multiply(temples, Image.frombytes('L', SIZE, bytes(
        round(alpha * min(1, max(0, (123 - r) / 52)))
        for r, _, _, alpha in output.get_flattened_data()
    ))))
    edge.save(OUTPUT / 'temple-hair.png')


def fill_buzz_hairline(front):
    """Close the front cutout gaps and fill the right temple with nearby curls."""
    output = front.copy()
    for bounds, offset in (((518, 58, 522, 64), 5), ((539, 61, 543, 64), 5)):
        left, top, right, bottom = bounds
        for y in range(top, bottom):
            for x in range(left, right):
                if front.getpixel((x, y))[3] < 185:
                    output.putpixel((x, y), front.getpixel((x + offset, y - 2)))
    temple = Image.new('RGBA', front.size)
    for y in range(72, 104):
        shift = round(6 * sin(pi * (y - 72) / 32) ** 2)
        if not shift:
            continue
        edge = next(x for x in range(554, 590) if front.getpixel((x, y))[3] > 190)
        for x in range(edge - shift, edge + 2):
            r, g, b, alpha = front.getpixel((x + shift, y))
            coverage = .58 if x == edge - shift else 1
            temple.putpixel((x, y), (r, g, b, round(alpha * coverage)))
    return Image.alpha_composite(temple, output)


def export_runtime_sprites():
    """Pack visible hair pixels while keeping their original rig coordinates."""
    bounds = {}
    names = ['temple-hair'] + [
        f'{style}-{kind}' for style in STYLES for kind in ('front', 'back', 'roots')
    ]
    names.extend(f'{style}-{kind}{size}' for style in WAVE_STYLES for kind in ('front', 'back')
                 for size in ('', '-small', '-large'))
    for name in names:
        source = OUTPUT / f'{name}.png'
        if not source.exists():
            continue
        image = Image.open(source).convert('RGBA')
        x0, y0, x1, y1 = image.getchannel('A').getbbox()
        cropped = image.crop((x0, y0, x1, y1))
        cropped.save(OUTPUT / f'{name}.webp', lossless=True, method=6, exact=True)
        bounds[name] = {'x': x0, 'y': y0, 'width': x1 - x0, 'height': y1 - y0}
    registry = ROOT / 'src/hair-sprite-bounds.js'
    registry.write_text('// Generated by scripts/export-hairstyle-layers.py.\n'
                        + 'const hairSpriteBounds = ' + json.dumps(bounds, indent=2) + ';\n',
                        encoding='utf-8')
    # Keep mobile textures in sync whenever any hairstyle is regenerated.
    from runpy import run_path
    run_path(str(ROOT / 'scripts/export-mobile-avatar.py'))


def main():
    OUTPUT.mkdir(exist_ok=True)
    clean_neck_outline()
    for style in STYLES:
        for kind in ('back', 'roots', 'front'):
            source = APPROVED / f'{style}-{kind}.png'
            if not source.exists():
                continue
            original = Image.open(source).convert('RGBA')
            if kind == 'roots':
                cleaned = clean_roots(original, style)
            else:
                cleaned = clean_cutout(original, FRONT_HAIR.get(style) if kind == 'front' else None)
                if style == 'ponytail' and kind == 'front':
                    cleaned = fill_ponytail_gap(cleaned)
                if style == 'buzz' and kind == 'front':
                    cleaned = fill_buzz_hairline(cleaned)
                if style in ('straight', 'bob') and kind == 'front':
                    cleaned = fit_centre_part_hairline(cleaned)
            cleaned.save(OUTPUT / source.name)
    export_runtime_sprites()


if __name__ == '__main__':
    main()
