"""Fit the painted jacket to the avatar without editing the underlying pose."""
from pathlib import Path
from math import exp
from runpy import run_path
from PIL import Image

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


def finish_cuffs(jacket):
    """Keep the cuff outline and soften the painted black holes at the grip."""
    source = jacket.copy()
    pixels = jacket.load()
    for left, right in ((202, 279), (741, 822)):
        for y in range(754, 795):
            for x in range(left, right):
                r, g, b, alpha = source.getpixel((x, y))
                if alpha < 240 or r >= 39:
                    continue
                if any(source.getpixel((x + dx, y + dy))[3] < 220
                       for dx, dy in ((-2, 0), (2, 0), (0, -2), (0, 2))):
                    continue
                sr, sg, sb, sample_alpha = source.getpixel((x, y - 13))
                if sample_alpha < 240:
                    continue
                amount = .75 * (1 - r / 39)
                shade = tuple(round(old + (sample - old) * amount) for old, sample in
                              zip((r, g, b), (sr, sg, sb)))
                pixels[x, y] = (*shade, alpha)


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
