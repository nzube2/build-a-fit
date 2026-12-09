"""Derive a smoother default arm contour from the approved avatar layers."""
from math import pi, sin
from pathlib import Path
from runpy import run_path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'assets/avatar-approved'
OUTPUT = ROOT / 'assets/avatar-dress-up'


def arm_span(alpha, y, side):
    side_pixels = range(130, 480) if side == -1 else range(894, 544, -1)
    edge = next(x for x in side_pixels if alpha.getpixel((x, y)) > 127)
    distance = next(i for i in range(1, 110) if alpha.getpixel((edge - side * i, y)) <= 127)
    inner = edge - side * (distance - 1)

    def antialiased_edge(x, direction):
        inside = alpha.getpixel((x, y))
        outside = alpha.getpixel((x + direction, y))
        return x + direction * (inside - 127) / (inside - outside)

    return antialiased_edge(edge, side), antialiased_edge(inner, -side)


def relaxed_pair(body, tint):
    alpha = body.getchannel('A')
    outputs = body.copy(), tint.copy()
    for side in (-1, 1):
        spans = {y: arm_span(alpha, y, side) for y in range(436, 778)}
        for y in range(465, 749):
            outer, inner = spans[y]
            elbow = sin(pi * (y - 465) / 284) ** 2
            smooth_outer = sum(spans[y + delta][0] * (29 - abs(delta))
                               for delta in range(-28, 29)) / 841
            # Soften the elbow contour and bring the middle of the forearm inward.
            inward = 8 * sin(pi * (y - 530) / 219) ** 2 if y >= 530 else 0
            target_outer = outer + (smooth_outer - outer) * elbow - side * inward
            target_inner = inner - side * (inward - 4 * elbow)
            ratio = (inner - outer) / (target_inner - target_outer)
            left = round(min(outer, inner, target_outer, target_inner)) - 4
            right = round(max(outer, inner, target_outer, target_inner)) + 5
            for original, output in zip((body, tint), outputs):
                row = original.crop((0, y, original.width, y + 1))
                change = row.transform((right - left, 1), Image.Transform.AFFINE,
                    (ratio, 0, outer + (left - target_outer) * ratio, 0, 1, 0),
                    Image.Resampling.BICUBIC)
                output.paste(change, (left, y))
    return outputs


if __name__ == '__main__':
    outline = run_path(str(ROOT / 'scripts/avatar-outline.py'))
    for size in ('small', 'medium', 'large'):
        suffix = '' if size == 'medium' else '-' + size
        body = Image.open(ART / f'character{suffix}.png').convert('RGBA')
        tint = Image.open(ART / f'skin{suffix}.png').convert('RGBA')
        relaxed, relaxed_skin = relaxed_pair(body, tint)
        relaxed, relaxed_skin = outline['refine_outline'](relaxed, relaxed_skin, outline['body_outline_strength'])
        relaxed.save(OUTPUT / f'relaxed-base-{size}.webp', lossless=True, method=6, exact=True)
        relaxed_skin.save(OUTPUT / f'relaxed-base-skin-{size}.webp', lossless=True, method=6, exact=True)
