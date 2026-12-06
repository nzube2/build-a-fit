"""Fit the painted jacket to the avatar without editing the underlying pose."""
from pathlib import Path
from runpy import run_path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
DRESS_UP = run_path(str(ROOT / 'scripts/export-dress-up-sprites.py'))
OUTPUT = ROOT / 'assets/avatar-dress-up'
SOURCE = ROOT / 'character-concepts/suede-aviator-painted.png'
# Match neckline, shoulder, upper arm, hem, and wrist heights to the rig.
ROWS = ((246, 267, .84), (279, 324, .84), (360, 465, .82), (500, 721, .80),
        (644, 953, .80), (764, 1015, .80), (797, 1039, .80))


def side_span(alpha, left, right, reverse=False):
    positions = range(right - 1, left - 1, -1) if reverse else range(left, right)
    start = None
    end = None
    for x in positions:
        if alpha[x] > 145:
            start = x if start is None else start
            end = x
        elif end is not None and abs(x - end) > 3:
            break
    return (start, end) if start is not None else None


def fit_inner_sleeves(row, base_alpha, y):
    """Extend the inside edge to cover the arm without pulling in the outside."""
    if not 594 <= y < 775:
        return row
    sleeve_alpha = row.getchannel('A').tobytes()
    arm_alpha = base_alpha.crop((0, y, row.width, y + 1)).tobytes()
    for left, right, reverse in ((145, 364, False), (660, 890, True)):
        sleeve = side_span(sleeve_alpha, left, right, reverse)
        arm = side_span(arm_alpha, left, right, reverse)
        if not sleeve or not arm:
            continue
        outer, inner = sleeve
        direction = -1 if reverse else 1
        need = (arm[1] - inner) * direction
        if need < -2:
            continue
        extra = min(34, need + 3, (775 - y) // 2)
        width = abs(inner - outer)
        if width < 10 or extra <= 0:
            continue
        ratio = width / (width + extra)
        source_left, source_right = sorted(sleeve)
        isolated = Image.new('RGBA', row.size)
        isolated.paste(row.crop((source_left - 4, 0, source_right + 5, 1)), (source_left - 4, 0))
        extension = isolated.transform(row.size, Image.Transform.AFFINE,
            (ratio, 0, outer * (1 - ratio), 0, 1, 0), Image.Resampling.BICUBIC)
        row = Image.alpha_composite(extension, row)
    return row


# Each path starts at the original sleeve, then follows its forearm to the wrist.
# The seam curves on each cuff follow the angle of that hand.
CUFFS = (
    ((165, 300), (182, 704), (
        ((181, 721), (197, 738), (224, 748)),
        ((238, 757), (260, 758), (277, 750)),
        ((278, 737), (273, 720), (284, 704)),
    ), ((216, 741), (231, 748), (257, 753), (275, 743))),
    ((714, 850), (832, 704), (
        ((832, 722), (816, 738), (802, 747)),
        ((789, 757), (762, 759), (742, 750)),
        ((744, 736), (745, 720), (732, 704)),
    ), ((808, 741), (790, 749), (763, 753), (744, 743))),
)


def curve(points):
    for step in range(25):
        t = step / 24
        u = 1 - t
        weights = (u ** 3, 3 * u * u * t, 3 * u * t * t, t ** 3)
        yield tuple(sum(weight * point[axis] for weight, point in zip(weights, points))
                    for axis in (0, 1))


def finish_cuffs(jacket):
    top, bottom, scale = 704, 797, 4
    for (left, right), start, segments, seam in CUFFS:
        old = jacket.crop((left, top, right, bottom))
        width, height = old.size
        mask = Image.new('L', (width * scale, height * scale))
        outline = [start]
        for segment in segments:
            outline.extend(curve((outline[-1], *segment)))
        def to_local(points, dy=0):
            return [((x - left) * scale, (y - top + dy) * scale) for x, y in points]
        ImageDraw.Draw(mask).polygon(to_local(outline), fill=255)
        alpha = mask.resize(old.size, Image.Resampling.LANCZOS)
        cuff = Image.new('RGBA', old.size)
        old_alpha = old.getchannel('A')
        for row in range(height):
            target = alpha.crop((0, row, width, row + 1)).point(lambda a: 255 if a > 125 else 0).getbbox()
            source_y = row * .40
            sy = int(source_y)
            source = old_alpha.crop((0, sy, width, sy + 1)).point(lambda a: 255 if a > 145 else 0).getbbox()
            if not target or not source:
                continue
            sl, _, sr, _ = source
            tl, _, tr, _ = target
            ratio = (sr - sl - 4) / (tr - tl)
            texture = old.transform((width, 1), Image.Transform.AFFINE,
                (ratio, 0, sl + 2 - tl * ratio, 0, 1, source_y), Image.Resampling.BICUBIC)
            cuff.paste(texture, (0, row))
        cuff.putalpha(alpha)
        # Outline and a narrow, shaded seam retain the painted suede texture.
        stitching = Image.new('RGBA', mask.size)
        drawing = ImageDraw.Draw(stitching)
        drawing.line(to_local(outline), fill=(28, 18, 14, 220), width=12)
        stitch = list(curve(seam))
        drawing.line(to_local(stitch, 1), fill=(31, 19, 14, 150), width=9)
        drawing.line(to_local(stitch, -1), fill=(128, 92, 71, 125), width=5)
        result = Image.alpha_composite(cuff, stitching.resize(old.size, Image.Resampling.LANCZOS))
        result.putalpha(alpha)
        jacket.paste(result, (left, top))

def main():
    source = Image.open(SOURCE).convert('RGBA')
    cropped = source.crop((90, 260, 940, 1042))
    cropped.putalpha(cropped.getchannel('A').point(lambda a: round(max(0, min(1, (a - 55) / 179)) * 255)))
    clean = Image.new('RGBA', source.size)
    clean.paste(cropped, (90, 260))
    jacket = Image.new('RGBA', DRESS_UP['SIZE'])
    base_alpha = Image.open(OUTPUT / 'shared-body-medium.png').getchannel('A')
    for (top, source_top, first), (bottom, source_bottom, last) in zip(ROWS, ROWS[1:]):
        for y in range(top, bottom):
            t = (y - top) / (bottom - top)
            scale = first + (last - first) * t
            source_y = source_top + (source_bottom - source_top) * t
            row = clean.transform((jacket.width, 1), Image.Transform.AFFINE,
                (1 / scale, 0, 512 * (1 - 1 / scale), 0, 1, source_y),
                Image.Resampling.BICUBIC)
            jacket.paste(fit_inner_sleeves(row, base_alpha, y), (0, y))
    finish_cuffs(jacket)
    jacket.save(OUTPUT / 'suede-aviator-painted-medium.png')
    for size, widths in DRESS_UP['BODY_WIDTHS'].items():
        DRESS_UP['proportion'](jacket, widths).save(OUTPUT / f'suede-aviator-painted-{size}.png')
    clean.crop(clean.getbbox()).save(OUTPUT / 'suede-aviator-painted-thumbnail.png')


if __name__ == '__main__':
    main()
