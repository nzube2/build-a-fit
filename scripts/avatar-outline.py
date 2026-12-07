"""Refine existing ink and alpha edges without redrawing the avatar."""
from PIL import Image, ImageChops, ImageFilter


def refine_outline(art, tint, strength_at_row):
    alpha = art.getchannel('A')
    inset = alpha.filter(ImageFilter.MinFilter(5))
    rim = ImageChops.subtract(alpha, inset).tobytes()
    output = art.copy()
    tint_output = tint.copy()
    source, target = art.load(), output.load()
    tint_source, tint_target = tint.load(), tint_output.load()
    for y in range(art.height):
        strength = strength_at_row(y)
        if strength <= 0:
            continue
        for x in range(art.width):
            if not rim[y * art.width + x]:
                continue
            r, g, b, a = source[x, y]
            fraction = rim[y * art.width + x] / 255
            clean_alpha = max(0, min(255, (a - 34) * 255 / 187))
            adjusted_alpha = round(a + strength * (clean_alpha - a))
            # Reinforce the warm outline only in the two-pixel perimeter.
            ink = fraction * strength * .55
            colour = tuple(round(c - max(0, c - dark) * ink)
                           for c, dark in zip((r, g, b), (44, 23, 20)))
            target[x, y] = (*colour, adjusted_alpha)
            tr, tg, tb, ta = tint_source[x, y]
            tint_colour = tuple(round(c - max(0, c - dark) * ink)
                                for c, dark in zip((tr, tg, tb), (44, 23, 20)))
            tint_target[x, y] = (*tint_colour, round(ta * adjusted_alpha / a))
    return output, tint_output


def body_outline_strength(y):
    # The head and torso overlap here, so retain the intentional feathering.
    return max(0, min(1, (y - 258) / 22))


def neck_outline_strength(y):
    return max(0, min(1, (y - 173) / 14, (258 - y) / 19))
