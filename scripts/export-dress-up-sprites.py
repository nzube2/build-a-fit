"""Export registered game sprites from the approved Medium tank illustration."""
from pathlib import Path
from runpy import run_path
from PIL import Image, ImageChops, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
APPROVED = ROOT / 'assets/avatar-approved'
OUTPUT = ROOT / 'assets/avatar-dress-up'
SOURCE = ROOT / 'character-concepts/mint-tank-review/medium-sprite-source.png'
SIZE = (1024, 1536)

# Target artboard rows and the matching features in the painted source.
# Keep neck, neckline, hem, hip, and fingertips registered to the existing pose.
REGISTRATION = (
    (220, 348, .62), (253, 425, .62), (280, 465, .60),
    (360, 608, .61), (420, 711, .63), (520, 904, .61),
    (625, 1085, .55), (805, 1327, .61), (879, 1450, .64),
)
BODY_ROWS = (280, 360, 425, 610, 735, 950, 1220, 1500)
BODY_WIDTHS = {
    'small': (1, .98, .93, .90, .87, .91, .96, 1),
    'large': (1, 1.02, 1.08, 1.12, 1.14, 1.10, 1.05, 1),
}



def register_upper(image):
    result = Image.new('RGBA', SIZE)
    for (top, source_top, left_scale), (bottom, source_bottom, right_scale) in zip(REGISTRATION, REGISTRATION[1:]):
        for y in range(top, bottom):
            t = (y - top) / (bottom - top)
            scale = left_scale + (right_scale - left_scale) * t
            sy = source_top + (source_bottom - source_top) * t
            result.paste(image.transform((SIZE[0], 1), Image.Transform.AFFINE,
                (1 / scale, 0, 509 - 511 / scale, 0, 1, sy), Image.Resampling.BICUBIC), (0, y))
    return result


def proportion(image, widths):
    result = image.copy()
    for top, bottom, start, end in zip(BODY_ROWS, BODY_ROWS[1:], widths, widths[1:]):
        for y in range(top, bottom):
            t = (y - top) / (bottom - top)
            inverse = 1 / (start + (end - start) * t * t * (3 - 2 * t))
            row = image.crop((0, y, SIZE[0], y + 1))
            result.paste(row.transform((SIZE[0], 1), Image.Transform.AFFINE,
                (inverse, 0, 512 * (1 - inverse), 0, 1, 0), Image.Resampling.BICUBIC), (0, y))
    return result


def fit_cropped_tank(image, body):
    """Shorten the tank and follow the avatar's waist instead of flaring out."""
    start = 512
    bottom = image.getbbox()[3]
    end = bottom - 22
    result = Image.new('RGBA', SIZE)
    body_alpha = body.getchannel('A')
    result.paste(image.crop((0, 0, SIZE[0], start)), (0, 0))
    for y in range(start, end):
        t = (y - start) / (end - start)
        source_y = start + (bottom - start) * t
        inverse = 1 / (1 - .04 * t * t)
        row = image.transform((SIZE[0], 1), Image.Transform.AFFINE,
            (inverse, 0, 512 * (1 - inverse), 0, 1, source_y), Image.Resampling.BICUBIC)
        torso = arm_bounds(body_alpha, y, 370, 650)
        garment = row.getbbox()
        if torso and garment:
            left, right = torso
            cloth_left, _, cloth_right, _ = garment
            width = right - left + 4
            if cloth_right - cloth_left > width:
                scale = (cloth_right - cloth_left) / width
                row = row.transform((SIZE[0], 1), Image.Transform.AFFINE,
                    (scale, 0, (cloth_left + cloth_right - (left + right) * scale) / 2, 0, 1, 0),
                    Image.Resampling.BICUBIC)
        result.paste(row, (0, y))
    return result


def tint_source(image):
    def ramp(value, low, high):
        return max(0, min(1, (value - low) / (high - low)))

    result = Image.new('RGBA', SIZE)
    result.putdata([
        (r, g, b, round(a * ramp(r - g, 16, 38) * ramp(g - b, 7, 20) * ramp(r, 38, 67)))
        for r, g, b, a in image.get_flattened_data()
    ])
    return result


def arm_bounds(alpha, y, left, right):
    positions = [x for x in range(left, right) if alpha.getpixel((x, y)) > 100]
    return (positions[0], positions[-1]) if positions else None


def smooth_shoulders(body, layers):
    """Blend the outer shoulder into the upper arm with a local contour warp."""
    outputs = [layer.copy() for layer in layers]
    alpha = body.getchannel('A')
    for side in (-1, 1):
        scan = range(260, 490) if side == -1 else range(765, 534, -1)
        edges = {}
        for y in range(314, 480):
            x = next(x for x in scan if alpha.getpixel((x, y)) > 127)
            inside = alpha.getpixel((x, y))
            outside = alpha.getpixel((x + side, y))
            edges[y] = x + side * (inside - 127) / (inside - outside)
        cap_y, join_y = 368, 458
        cap = sum(edges[y] for y in range(364, 373)) / 9
        join = sum(edges[y] for y in range(454, 463)) / 9
        for y in range(342, 467):
            edge = edges[y]
            # Bridge the shoulder cap and the arm directly through the pinch.
            # The cap and the upper arm provide fixed landmarks for each size.
            t = max(0, min(1, (y - cap_y) / (join_y - cap_y)))
            target = cap + (join - cap) * t * t * (3 - 2 * t)
            taper = min(1, (y - 342) / 30, (467 - y) / 26)
            shift = (target - edge) * taper * taper * (3 - 2 * taper)
            anchor = edge - side * 42
            left = round(min(anchor, edge + side * 8))
            right = round(max(anchor, edge + side * 8))
            scale = (edge - anchor) / (edge + shift - anchor)
            for layer, output in zip(layers, outputs):
                row = layer.crop((0, y, layer.width, y + 1))
                fitted = row.transform((right - left, 1), Image.Transform.AFFINE,
                    (scale, 0, anchor + (left - anchor) * scale, 0, 1, 0),
                    Image.Resampling.BICUBIC)
                output.paste(fitted, (left, y))
    return outputs


def rebuild_body(original, painted, garment):
    """Bake a shared base with a neutral underlayer and the original lower arms."""
    cleaned = painted.copy()
    pixels = cleaned.load()
    tank_alpha = garment.getchannel('A')
    for y in range(260, 633):
        for x in range(275, 753):
            r, g, b, alpha = pixels[x, y]
            if tank_alpha.getpixel((x, y)) >= 32:
                distance = min(125, abs(x - 510))
                shade = round(distance * .16)
                if 379 + round(distance * .035) <= y <= 504 - round(distance * .035):
                    r, g, b = (65 - shade // 3, 52 - shade // 3, 49 - shade // 3)
                else:
                    r, g, b = (184 - shade, 112 - shade, 66 - shade)
            if alpha and r - g > 16 and g - b > 7:
                # Match the original Bronze reference at the arm join before
                # deriving the other skin tones from the shared skin sprite.
                r, g, b = round(r * .81 + 1), round(g * .80 + 1), round(b * .78 + 2)
            pixels[x, y] = (r, g, b, alpha)

    original_alpha = original.getchannel('A')
    painted_alpha = cleaned.getchannel('A')
    body = original.copy()
    for y in range(253, 633):
        row = cleaned.crop((0, y, SIZE[0], y + 1))
        if 369 <= y < 475:
            # Above the elbow, extend the approved arm contour upward instead
            # of following the square silhouette of its old sleeve.
            for left, right in ((295, 404), (616, 725)):
                before = arm_bounds(original_alpha, max(425, y), left, right)
                after = arm_bounds(painted_alpha, y, left, right)
                if before and after:
                    is_left = left < 512
                    outer = 0 if is_left else 1
                    inner = 1 - outer
                    source_outer = after[outer]
                    target_outer = before[outer] + max(0, 425 - y) * (.20 if is_left else -.20)
                    t = min(1, (y - 369) / 56)
                    target_outer = source_outer + (target_outer - source_outer) * t * t * (3 - 2 * t)
                    anchor = right if is_left else left
                    inner_blend = min(1, max(0, (y - 425) / 16))
                    source_inner = anchor + (after[inner] - anchor) * inner_blend
                    target_inner = anchor + (before[inner] - anchor) * inner_blend
                    factor = (source_inner - source_outer) / (target_inner - target_outer)
                    registered = row.transform((right - left, 1), Image.Transform.AFFINE,
                        (factor, 0, source_outer + (left - target_outer) * factor, 0, 1, 0),
                        Image.Resampling.BICUBIC)
                    row.paste(registered, (left, 0))
        previous = original.crop((0, y, SIZE[0], y + 1))
        if y >= 415:
            t = min(1, (y - 415) / 60)
            blend = t * t * (3 - 2 * t)
            for left, right in ((0, 404), (616, SIZE[0])):
                row.paste(Image.blend(row.crop((left, 0, right, 1)),
                    previous.crop((left, 0, right, 1)), blend), (left, 0))
        if y < 272:
            neck = row.crop((452, 0, 564, 1))
            row.paste(Image.blend(previous.crop((452, 0, 564, 1)), neck,
                (y - 253) / 19), (452, 0))
        if y >= 605:
            row = Image.blend(row, previous, (y - 605) / 28)
        body.paste(row, (0, y))
    return body


def main():
    outline = run_path(str(ROOT / 'scripts/avatar-outline.py'))
    OUTPUT.mkdir(exist_ok=True)
    source = Image.open(SOURCE).convert('RGBA')
    clean = Image.new('RGBA', source.size)
    tank_mask = Image.new('L', source.size)
    pixels = source.get_flattened_data()
    clean.putdata([(r, g, b, a if not (r > 120 and b > 105 and min(r, b) - g > 40) else 0)
                   for r, g, b, a in pixels])
    tank_mask.putdata([255 if 439 <= i // source.width <= 1090 and g > r + 8 and b > r + 5 else 0
                       for i, (r, g, b, _) in enumerate(pixels)])
    tank_mask = ImageChops.multiply(tank_mask.filter(ImageFilter.MaxFilter(11)), clean.getchannel('A'))
    tank = clean.copy()
    tank.putalpha(tank_mask)
    upper = register_upper(clean)
    garment = register_upper(tank)
    original = Image.open(APPROVED / 'character.png').convert('RGBA')
    body = rebuild_body(original, upper, garment)
    garment = fit_cropped_tank(garment, body)
    for name in ('medium', 'small', 'large'):
        fitted_body = proportion(body, BODY_WIDTHS[name]) if name in BODY_WIDTHS else body
        fitted_tank = proportion(garment, BODY_WIDTHS[name]) if name in BODY_WIDTHS else garment
        fitted_body, fitted_skin = smooth_shoulders(fitted_body, (fitted_body, tint_source(fitted_body)))
        fitted_body, fitted_skin = outline['refine_outline'](fitted_body, fitted_skin, outline['body_outline_strength'])
        fitted_body.save(OUTPUT / f'shared-body-{name}.png')
        fitted_tank.save(OUTPUT / f'mint-tank-{name}.png')
        fitted_skin.save(OUTPUT / f'shared-body-skin-{name}.png')
    garment.crop(garment.getbbox()).save(OUTPUT / 'mint-tank-thumbnail.png')



if __name__ == '__main__':
    main()
