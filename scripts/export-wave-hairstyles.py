"""Fit the original wave paintings to Build a Fit's fixed 2D avatar rig."""
from pathlib import Path
from runpy import run_path
from math import sin

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'character-concepts/wave-hairstyles'
OUTPUT = ROOT / 'assets/avatar-hair'
BODY_EXPORT = run_path(str(ROOT / 'scripts/export-dress-up-sprites.py'))

# Coordinates are traced on the approved 1536 Ã— 1024 character sheet.
OUTLINES = {
    'bouncy-unit': [(1087, 61), (1112, 28), (1154, 19), (1200, 26), (1229, 48),
        (1268, 102), (1291, 147), (1309, 174), (1307, 234), (1328, 256),
        (1344, 286), (1350, 359), (1329, 396), (1290, 420), (1258, 467),
        (1202, 467), (1182, 458), (1186, 390), (1175, 320), (1109, 313),
        (1127, 394), (1104, 461), (1066, 475), (1076, 527), (1038, 515),
        (1005, 466), (987, 427), (957, 364), (949, 322), (973, 273),
        (979, 222), (995, 171), (1022, 118), (1052, 73)],
}

# Forehead, face and neck openings, traced independently of the silhouette.
OPENINGS = {
    'bouncy-unit': [(1090, 103), (1117, 83), (1158, 84), (1185, 95),
        (1196, 114), (1197, 141), (1208, 166), (1208, 190), (1194, 211),
        (1182, 237), (1182, 273), (1191, 300), (1174, 319), (1111, 319),
        (1105, 298), (1105, 258), (1099, 226), (1086, 208), (1071, 188),
        (1071, 160), (1078, 130)],
}

# The narrow deep-wave locks and the broader bouncy curls pass over the tee.
FRONT_LOCKS = {
    'bouncy-unit': [[(1031, 219), (1105, 227), (1125, 315), (1121, 384),
        (1117, 425), (1083, 460), (1038, 459), (1008, 428), (990, 378), (993, 322)],
        [(1181, 208), (1261, 213), (1309, 275), (1313, 340), (1290, 411),
         (1263, 450), (1221, 465), (1182, 451), (1173, 415), (1172, 357), (1176, 310)]],
}

BOUNCY_CENTRE = 1143


def polygon_mask(size, polygons):
    mask = Image.new('L', (size[0] * 2, size[1] * 2))
    draw = ImageDraw.Draw(mask)
    for polygon in polygons:
        draw.polygon([(x * 2, y * 2) for x, y in polygon], fill=255)
    return mask.resize(size, Image.Resampling.LANCZOS)


def extract_bouncy_layers(sheet):
    style = 'bouncy-unit'
    outline = polygon_mask(sheet.size, [OUTLINES[style]])
    opening = polygon_mask(sheet.size, [OPENINGS[style]])
    allowed = ImageChops.multiply(outline, ImageChops.invert(opening))
    locks = polygon_mask(sheet.size, FRONT_LOCKS[style])
    front_mask = Image.new('L', sheet.size)
    rear_mask = Image.new('L', sheet.size)
    for y in range(22, 527):
        for x in range(BOUNCY_CENTRE - 245, BOUNCY_CENTRE + 245):
            shape = allowed.getpixel((x, y))
            if not shape:
                continue
            r, g, b, _ = sheet.getpixel((x, y))
            # The cream matte, skin and charcoal tee all have a different
            # colour from the brown-black hair within the traced regions.
            matte = max(0, min(1, (148 - r) / 35, (53 - r + g) / 22))
            if y >= 283:
                # The tee survived the first cutout as grey patches around
                # the curl ends. Keep warmer strands and their dark outlines.
                warmth = (r - b) / max(1, r)
                threshold = .31 + .075 * max(0, min(1, (y - 320) / 30))
                matte *= max(0, min(1, (warmth - threshold) / .09))
            opacity = round(matte * shape)
            upper = max(0, min(1, (238 - y) / 26))
            foreground = max(upper, locks.getpixel((x, y)) / 255)
            front_alpha = round(opacity * foreground)
            front_mask.putpixel((x, y), front_alpha)
            # SVG composites the layers with source-over. Preserve the original
            # opacity through the overlap so the split cannot leave a pale band.
            rear_alpha = round(255 * (opacity - front_alpha) / (255 - front_alpha)) if front_alpha < 255 else 0
            rear_mask.putpixel((x, y), rear_alpha)
    result = {}
    lower_curls = (960, 335, 1335, 483)
    curl_mask = front_mask.crop(lower_curls)
    # Close tiny holes in bright strand highlights while retaining the open
    # spaces between curl tips. Discard stray, low-opacity tee pixels.
    curl_mask = curl_mask.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(9))
    curl_mask = curl_mask.point(lambda a: max(0, min(255, round((a - 28) * 255 / 227))))
    front_mask.paste(curl_mask, lower_curls[:2])
    highlight = (993, 337, 1031, 367)
    inner = front_mask.crop(highlight)
    front_mask.paste(inner.filter(ImageFilter.MaxFilter(17)).filter(ImageFilter.MinFilter(17)), highlight[:2])
    for layer, mask in [('front', front_mask), ('back', rear_mask)]:
        image = sheet.copy()
        image.putalpha(mask)
        result[layer] = image
    return result


def fit_bouncy_sprite(image):
    return image.transform(BODY_EXPORT['SIZE'], Image.Transform.AFFINE,
        (1 / .91, 0, BOUNCY_CENTRE - 512 / .91, 0, 1 / .94, 17),
        Image.Resampling.BICUBIC)


def original_deep_wave():
    """Restore the first Deep Wave cutout and its original registered fit."""
    image = Image.open(SOURCE / 'deep-wave.png').convert('RGBA')
    image.putalpha(image.getchannel('A').point(lambda a: 0 if a < 17 else a))
    art = Image.new('RGBA', BODY_EXPORT['SIZE'])
    rows = ((30, 15), (160, 68), (205, 86), (290, 130), (430, 205), (530, 270),
            (700, 365), (1000, 520), (1536, 765))
    for (source_top, top), (source_end, bottom) in zip(rows, rows[1:]):
        for y in range(top, bottom):
            fade = max(0, min(1, (y - 82) / 91))
            scale = .478 + .042 * fade * fade * (3 - 2 * fade)
            source_y = source_top + (source_end - source_top) * (y - top) / (bottom - top)
            row = image.transform((art.width, 1), Image.Transform.AFFINE,
                (1 / scale, 0, image.width / 2 - 512 / scale, 0, 1, source_y),
                Image.Resampling.BICUBIC)
            art.paste(row, (0, y))
    alpha = art.getchannel('A')
    # Reveal a small shoulder sliver at the mid-length transition. The local
    # erosion follows the existing wave contour and does not shorten the
    # neckline or the lower ends of the hairstyle.
    shoulder_band = alpha.crop((0, 430, art.width, 570)).filter(ImageFilter.MinFilter(5))
    alpha.paste(shoulder_band, (0, 430))
    front_mask = Image.new('L', art.size)
    front_pixels = front_mask.load()
    nape = Image.new('RGBA', art.size)
    for y in range(765):
        blend = max(0, min(1, (y - 175) / 75))
        left = 369 - min(20, max(0, (y - 280) / 20))
        right = 1024 - left
        for x in range(230, 794):
            foreground = max(0, min(1, (min(x - left, right - x) + 6) / 12))
            front_pixels[x, y] = round(255 * (1 - blend * (1 - foreground)))
        if not 145 <= y < 287:
            continue
        left = next((x for x in range(510, 235, -1) if alpha.getpixel((x, y)) > 220), None)
        right = next((x for x in range(514, 789) if alpha.getpixel((x, y)) > 220), None)
        if left is None or right is None:
            continue
        fade = min(1, (y - 145) / 13, (287 - y) / 17)
        for x in range(left - 3, right + 4):
            distance = max(0, min(x - left, right - x))
            sample = left - 7 - distance % 13 if x <= 512 else right + 7 + distance % 13
            r, g, b, _ = art.getpixel((sample, y))
            nape.putpixel((x, y), (round(r * .72), round(g * .72), round(b * .72), round(255 * fade)))
    # Keep the outer S-wave in the rear layer through the arm zone. The front
    # layer receives a row-following inset, so its edge follows the painted
    # wave rather than becoming a straight vertical cutoff. The rear layer
    # still supplies the full volume and texture behind the arms.
    arm_safe = Image.new('L', art.size)
    safe_draw = ImageDraw.Draw(arm_safe)
    alpha_pixels = alpha.load()
    for y in range(765):
        occupied = [x for x in range(art.width) if alpha_pixels[x, y] > 8]
        if len(occupied) < 2:
            continue
        left_edge, right_edge = occupied[0], occupied[-1]
        transition = max(0, min(1, (y - 235) / 105))
        transition = transition * transition * (3 - 2 * transition)
        inset = round(transition * (52 + 10 * (0.5 + 0.5 * sin((y - 320) / 52))))
        safe_draw.rectangle((left_edge + inset, y, right_edge - inset, y), fill=255)
    arm_safe = arm_safe.filter(ImageFilter.GaussianBlur(3))
    front_mask = arm_safe
    front = art.copy()
    front_alpha = ImageChops.multiply(alpha, front_mask)
    front.putalpha(front_alpha)
    # The front and back are composited, so their alpha values cannot simply
    # add up. Compensate the back layer to keep the original opacity at seams.
    rear_alpha = bytes(
        round(255 * (total - over) / (255 - over)) if over < 255 else 0
        for total, over in zip(alpha.tobytes(), front_alpha.tobytes())
    )
    art.putalpha(Image.frombytes('L', art.size, rear_alpha))
    return {'front': front, 'back': Image.alpha_composite(nape, art)}


if __name__ == '__main__':
    sheet = Image.open(SOURCE / 'approved-sheet.png').convert('RGBA')
    bouncy = {layer: fit_bouncy_sprite(image)
              for layer, image in extract_bouncy_layers(sheet).items()}
    for style, layers in {'deep-wave': original_deep_wave(), 'bouncy-unit': bouncy}.items():
        for layer, sprite in layers.items():
            sprite.save(OUTPUT / f'{style}-{layer}.png', optimize=True)
            for size, widths in BODY_EXPORT['BODY_WIDTHS'].items():
                BODY_EXPORT['proportion'](sprite, widths).save(
                    OUTPUT / f'{style}-{layer}-{size}.png', optimize=True)
    run_path(str(ROOT / 'scripts/export-hairstyle-layers.py'))['export_runtime_sprites']()
