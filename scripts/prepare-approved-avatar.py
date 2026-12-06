"""Extract registered PNG layers from the approved concept art. Requires Pillow."""
import re
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
CONCEPT = ROOT / "character-concepts/v1"
OUTPUT = ROOT / "assets/avatar-approved"
OUTPUT.mkdir(parents=True, exist_ok=True)

master = Image.open(CONCEPT / "character-master.png").convert("RGBA")
sheet = Image.open(CONCEPT / "hairstyle-approval-sheet.png").convert("RGB")
SIZE = master.size
EMPTY = (0, 0, 0, 0)


def ramp(value, low, high):
    return min(1.0, max(0.0, (value - low) / (high - low)))


def polygon(size, points):
    mask = Image.new("L", size)
    ImageDraw.Draw(mask).polygon(points, fill=255)
    return mask


def save(name, image):
    image.save(OUTPUT / f"{name}.png", optimize=True)


# The approval sheet's buzz-cut panel is the shared head registration.
# Keep the approved head below its crown, and keep the master from the neck down.
# All seven hairstyles are registered to the same eye line.
HEAD_ANCHOR = (584, 144)
MASTER_ANCHOR = (512, 136)
HEAD_SCALE = 1.04


def register(image, box, anchor, scale=HEAD_SCALE, horizontal=None):
    left, top = box[:2]
    horizontal = horizontal or scale
    x = round(MASTER_ANCHOR[0] + (left-anchor[0])*horizontal)
    y = round(MASTER_ANCHOR[1] + (top-anchor[1])*scale)
    sprite = image.resize((round(image.width*horizontal), round(image.height*scale)), Image.Resampling.LANCZOS)
    layer = Image.new("RGBA", SIZE)
    layer.paste(sprite, (x, y))
    return layer


def clean_edge_colours(image, light_threshold):
    """Replace light backdrop contamination on semi-transparent edges."""
    pixels = list(image.get_flattened_data())
    width, height = image.size
    cleaned = pixels.copy()
    for index, (r, g, b, alpha) in enumerate(pixels):
        if not 0 < alpha < 247 or r < light_threshold or g < r * .62:
            continue
        x, y = index % width, index // width
        nearest = None
        for dy in range(-3, 4):
            for dx in range(-3, 4):
                distance = dx*dx + dy*dy
                if not distance or not (0 <= x+dx < width and 0 <= y+dy < height):
                    continue
                cr, cg, cb, ca = pixels[(y+dy)*width + x+dx]
                if ca >= 247 and r-cr > 24 and g-cg > 17:
                    if nearest is None or distance < nearest[0]:
                        nearest = (distance, cr, cg, cb)
        if nearest:
            _, cr, cg, cb = nearest
            blend = ramp(r-cr, 24, 70)
            cleaned[index] = (*[round(a*(1-blend)+b*blend) for a,b in zip((r,g,b),(cr,cg,cb))], alpha)
    image.putdata(cleaned)
    return image


def tint_source(image):
    result = Image.new("RGBA", image.size)
    result.putdata([
        (r,g,b,round(a*ramp(r-g,16,38)*ramp(g-b,7,20)*ramp(r,38,67))) if a else EMPTY
        for r,g,b,a in image.get_flattened_data()
    ])
    return result


body = Image.new("RGBA", SIZE)
body.putdata([
    (r,g,b,round(a*ramp(index//SIZE[0], 220, 256))) if a and index//SIZE[0] > 220 else EMPTY
    for index,(r,g,b,a) in enumerate(master.get_flattened_data())
])
save("character", body)
save("skin", tint_source(body))


def body_proportion(image, widths):
    """Vary body width by anatomy while keeping the neck and artboard fixed."""
    result = Image.new("RGBA", image.size)
    # Y positions in the approved character master.
    anchors = (280, 360, 425, 610, 735, 950, 1220, 1500)
    for (top, lower), (first, last) in zip(zip(anchors, anchors[1:]), zip(widths, widths[1:])):
        for y in range(top, lower):
            phase = (y-top)/(lower-top)
            width = first + (last-first)*phase*phase*(3-2*phase)
            inverse = 1/width
            row = image.crop((0, y, SIZE[0], y+1)).transform(
                (SIZE[0], 1), Image.Transform.AFFINE,
                (inverse, 0, MASTER_ANCHOR[0]*(1-inverse), 0, 1, 0),
                Image.Resampling.BICUBIC,
            )
            result.paste(row, (0, y))
    result.paste(image.crop((0, 0, SIZE[0], anchors[0])), (0, 0))
    result.paste(image.crop((0, anchors[-1], SIZE[0], SIZE[1])), (0, anchors[-1]))
    return result


for name, widths in {
    "small": (1, .98, .93, .90, .87, .91, .96, 1),
    "large": (1, 1.02, 1.08, 1.12, 1.14, 1.10, 1.05, 1),
}.items():
    proportion = body_proportion(body, widths)
    save(f"character-{name}", proportion)
    save(f"skin-{name}", tint_source(proportion))


head_box = (501, 46, 664, 274)
head_source = sheet.crop(head_box)
head_outline = polygon(head_source.size, [
    (x-head_box[0], y-head_box[1]) for x,y in [
        (511,126),(515,102),(529,79),(551,64),(582,59),(608,62),
        (634,74),(652,103),(654,130),(661,137),(660,159),(650,175),
        (642,187),(628,210),(624,245),(630,274),(541,274),(549,247),
        (545,209),(531,188),(519,179),(508,168),(503,151),(504,136),
    ]
]).filter(ImageFilter.GaussianBlur(.65))
head_interior = head_outline.filter(ImageFilter.MinFilter(9))
head_pixels = []
for index, ((r,g,b), outline, interior) in enumerate(zip(
    head_source.get_flattened_data(), head_outline.get_flattened_data(), head_interior.get_flattened_data(),
)):
    x = head_box[0] + index % head_source.width
    y = head_box[1] + index // head_source.width
    distance = abs(x - 584)
    # This is one permanent scalp plate. Hair roots rise above the approved face.
    hairline = 72 + .0065 * distance**2
    fade = ramp(y, hairline-1, hairline+19)
    is_paper = (1-interior/255)*ramp(r, 185, 223)*ramp(g, 153, 200)*ramp(b, 125, 177)
    opacity = round(outline * (1-ramp(y, 246, 274)))
    if y < 117 and distance < 76:
        # Use the clean forehead's warm gradient above the existing hairline.
        # Fade into the original pixels before the arched brows.
        strength = max(fade, ramp(y, 103, 116))
        if r < 130 and y < 105:
            strength *= ramp(r, 67, 134)
        reference = (171-round(distance*.22), 95-round(distance*.18), 52-round(distance*.13))
        r,g,b = (round(a*strength + base*(1-strength)) for a,base in zip((r,g,b),reference))
        if distance > 71:
            opacity = round(opacity*(1-is_paper))
    else:
        opacity = round(opacity*(1-is_paper))
    head_pixels.append((r,g,b,opacity) if opacity else EMPTY)
head = Image.new("RGBA", head_source.size)
head.putdata(head_pixels)
head = clean_edge_colours(head, 169)
# Re-ink the neck silhouette above the feathered head-to-body join.
neck_core = head.getchannel("A").point(lambda alpha: 255 if alpha >= 195 else 0)
neck_outline = neck_core.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(.55))
neck_ink = Image.new("RGBA", head.size)
for y in range(145, 216):
    source_y = y + head_box[1]
    strength = ramp(source_y, 194, 202) * (1-ramp(source_y, 242, 261))
    edge = neck_core.crop((0, y, head.width, y+1)).getbbox()
    if edge is None or not strength:
        continue
    for x in range(max(0, edge[0]-3), min(head.width, edge[2]+3)):
        if edge[0]+3 <= x < edge[2]-3:
            continue
        alpha = round(neck_outline.getpixel((x,y))*strength*.88)
        if alpha:
            neck_ink.putpixel((x,y),(48,24,23,alpha))
head = register(Image.alpha_composite(neck_ink, head), head_box, HEAD_ANCHOR)
save("head", head)
save("head-skin", tint_source(head))

# Crop-local contours are traced from each approved panel. The central exclusion
# follows that panel's face and shirt openings, so no alternate face is used.
# Coordinates are on the original approval sheet, and eye anchors register to
# the master at (512, 136). The rear contours are confined to the side volume.
styles = {
    "original": {
        "box": (98, 19, 322, 215), "anchor": (216, 144),
        "outline": [(100,119),(109,72),(144,42),(192,20),(237,21),(288,43),(319,83),
                    (320,140),(308,179),(279,210),(264,213),(266,174),(277,145),
                    (274,119),(262,92),(243,82),(216,79),(189,82),(166,95),
                    (152,119),(151,153),(161,182),(169,205),(153,211),(128,194),(110,170)],
    },
    "buzz": {
        "box": (498, 23, 668, 151), "anchor": (584, 144),
        "outline": [(499,118),(504,58),(522,38),(562,26),(611,27),(640,43),(659,76),(661,142),
                    (651,137),(648,106),(642,86),(627,79),(605,78),(583,74),(560,78),(538,85),(526,103),(518,138),(506,143)],
    },
    "curls": {
        "box": (795, 17, 1123, 289), "anchor": (962, 144),
        # Follow the approved curl frame, keeping the cheek opening and letting
        # the colour mask resolve individual strands against the paper.
        "outline": [(796,192),(799,128),(820,70),(849,36),(889,19),(946,17),(976,17),
                    (1038,19),(1080,47),(1108,95),(1122,154),(1122,220),(1102,255),
                    (1074,278),(1042,287),(1002,280),(979,273),(981,243),(994,221),
                    (1008,197),(1021,171),(1036,145),(1030,121),(1019,101),(1002,87),
                    (979,82),(964,77),(945,83),(924,84),(907,98),(894,117),(886,142),
                    (900,170),(920,199),(937,223),(942,243),(947,268),(923,285),
                    (879,288),(846,270),(819,245),(803,217)],
        "rear": [(883,151),(911,154),(934,196),(950,243),(950,275),(923,272),(901,227)],
        "rear_right": [(1012,151),(1041,157),(1026,224),(1011,270),(976,275),(977,241),(992,196)],
    },
    "straight": {
        "box": (1182, 17, 1490, 460), "anchor": (1341, 143),
        "outline": [(1186,456),(1191,378),(1212,259),(1232,145),(1253,68),(1285,35),(1325,20),
                   (1358,20),(1404,32),(1431,60),(1451,121),(1467,217),(1488,342),(1489,455),
                   (1474,459),(1450,459),(1434,456),(1408,456),(1396,452),(1391,358),(1388,278),
                   (1380,220),(1399,170),(1396,127),(1386,101),(1369,76),(1342,53),(1320,66),
                   (1294,96),(1286,125),(1285,170),(1299,211),(1295,273),(1287,318),(1280,397),
                   (1278,451),(1263,457),(1231,459),(1201,459)],
        "rear": [(1187,220),(1237,205),(1266,239),(1231,327),(1182,353)],
        "rear_right": [(1431,204),(1489,216),(1490,354),(1462,329)],
    },
    "bob": {
        "box": (95, 527, 330, 752), "anchor": (215, 650),
        "outline": [(98,694),(105,645),(126,596),(159,550),(198,530),(232,530),(270,550),(301,590),
                    (319,640),(327,691),(313,727),(273,750),(244,748),(242,730),(269,690),(277,647),
                    (267,616),(252,590),(215,562),(177,590),(162,614),(154,647),(161,692),(187,729),
                    (187,746),(145,742),(111,725)],
        "rear": [(95,679),(153,673),(192,744),(191,752),(95,752)],
        "rear_right": [(276,679),(330,679),(330,752),(242,752),(242,736)],
    },
    "ponytail": {
        "box": (500, 519, 738, 891), "anchor": (585, 650),
        "outline": [(503,643),(507,596),(529,555),(565,533),(576,520),(629,519),(671,541),
                    (697,588),(701,646),(722,684),(725,732),(737,776),(727,821),(703,857),
                    (682,882),(651,879),(621,854),(622,812),(616,770),(609,738),(616,704),(635,669),
                    (649,631),(639,612),(617,599),(583,594),(548,606),(531,626),(521,649)],
        "rear": [(653,521),(738,521),(738,735),(685,735),(651,669),(650,619),(632,564)],
        "rear_neck": [(634,645),(673,662),(677,714),(661,759),(637,791),(605,783),(601,736),(607,697)],
    },
    "braids": {
        "box": (824, 528, 1102, 961), "anchor": (963, 650),
        "outline": [(827,960),(827,873),(834,784),(848,711),(857,639),(877,581),(904,547),(934,532),
                    (966,531),(1010,535),(1043,559),(1066,610),(1077,677),(1083,740),(1095,826),
                    (1100,959),(1074,961),(1033,960),(1031,892),(1026,810),(1004,780),(988,754),(979,718),
                    (1009,664),(1028,623),(1014,608),(995,595),(964,585),(932,590),(909,602),
                    (897,620),(902,652),(930,689),(946,725),(917,782),(908,826),(902,886),(899,957),(876,960)],
        "rear": [(823,699),(855,700),(878,732),(856,806),(823,835)],
        "rear_neck": [(882,642),(914,645),(944,693),(948,732),(930,761),(909,736),(895,696)],
        "rear_right": [(1066,699),(1103,699),(1103,839),(1075,809)],
        "rear_neck_right": [(1017,644),(1041,648),(1024,704),(1021,750),(1011,785),(994,788),(977,743),(980,699)],
    },
}

# The part is exposed scalp, so it shares the skin tint instead of hair colour.
root_boxes = {
    "original": (147, 31, 281, 84),
    "curls": (958, 21, 970, 66),
    "straight": (1333, 20, 1351, 68),
    "bob": (206, 530, 225, 569),
    "braids": (886, 532, 1047, 597),
}

for style, spec in styles.items():
    left, top, right, bottom = spec["box"]
    crop = sheet.crop(spec["box"])

    def local(points):
        return [(x-left, y-top) for x, y in points]

    shape = polygon(crop.size, local(spec["outline"])).filter(ImageFilter.GaussianBlur(.65))
    rear = Image.new("L", crop.size)
    rear_draw = ImageDraw.Draw(rear)
    for key in ("rear", "rear_right", "rear_neck", "rear_neck_right"):
        if key in spec:
            rear_draw.polygon(local(spec[key]), fill=255)
    rear = rear.filter(ImageFilter.GaussianBlur(1))
    front_pixels, back_pixels = [], []
    for index, ((r, g, b), inside, behind) in enumerate(zip(crop.get_flattened_data(), shape.get_flattened_data(), rear.get_flattened_data())):
        # Paper and warm skin are excluded inside the hand-traced contour.
        coverage = inside * (1 - ramp(r, 144, 200)) * (1 - ramp(r-g, 27, 52))
        if style in ("straight", "braids"):
            row = index // crop.width
            coverage *= 1 - ramp(row, crop.height - 13, crop.height + 1)
        # The pieces overlap at the handoff instead of compositing two 50% edges.
        front_alpha = round(coverage * (1 - ramp(behind, 92, 255)))
        back_alpha = round(coverage * ramp(behind, 0, 125))
        front_pixels.append((r, g, b, front_alpha) if front_alpha else EMPTY)
        back_pixels.append((r, g, b, back_alpha) if back_alpha else EMPTY)
    scale = {"original": 1.04, "buzz": 1.04, "curls": 1.02, "straight": 1.02, "bob": 1.05, "ponytail": 1.06, "braids": 1.04}[style]
    if style in root_boxes:
        roots_box = root_boxes[style]
        roots = sheet.crop(roots_box)
        roots_layer = Image.new("RGBA", roots.size)
        roots_layer.putdata([
            (r,g,b,round(255*ramp(r-g,25,42)*ramp(g-b,11,24)*(1-ramp(r,182,215))))
            for r,g,b in roots.get_flattened_data()
        ])
        save(f"{style}-roots", register(roots_layer, roots_box, spec["anchor"], scale))
    layers = {}
    for side, pixels in (("front", front_pixels), ("back", back_pixels)):
        if side == "back" and not spec.get("rear"):
            continue
        isolated = Image.new("RGBA", crop.size)
        isolated.putdata(pixels)
        layers[side] = clean_edge_colours(isolated, 90 if style == "ponytail" else 106)

    if style == "ponytail":
        # Ink the outer edge of the combined tail. An outline on each piece
        # separately would leave a dark stroke across their overlap.
        combined = ImageChops.lighter(*(layer.getchannel("A") for layer in layers.values()))
        hair_core = Image.new("L", crop.size)
        hair_core.putdata([
            255 if alpha >= 210 and r < 115 else 0
            for (r, _, _), alpha in zip(crop.get_flattened_data(), combined.get_flattened_data())
        ])
        solid_tail = hair_core.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
        ink = {side: Image.new("RGBA", crop.size) for side in layers}
        for y in range(6, crop.height-8):
            row = solid_tail.crop((0, y, crop.width, y+1)).tobytes()
            runs = list(re.finditer(rb"\xff{9,}", row))
            if not runs or runs[-1].end()+left < 651:
                continue
            right_edge = runs[-1].end()
            # Drop pale detached fragments before drawing one antialiased edge.
            for layer in layers.values():
                layer.paste(EMPTY, (right_edge, y, crop.width, y+1))
            for x, alpha in ((right_edge-2, 220), (right_edge-1, 240), (right_edge, 100)):
                if x >= crop.width:
                    continue
                behind = rear.getpixel((x,y))
                ink["front"].putpixel((x,y),(30,21,20,round(alpha*(1-ramp(behind,92,255)))))
                ink["back"].putpixel((x,y),(30,21,20,round(alpha*ramp(behind,0,125))))
        layers = {side: Image.alpha_composite(ink[side], layer) for side, layer in layers.items()}

    for side, layer in layers.items():
        save(f"{style}-{side}", register(layer, spec["box"], spec["anchor"], scale))
