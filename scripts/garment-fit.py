"""Fit transparent garment artwork against the registered avatar silhouette.

Garment artwork is registered with a per-piece pose box. The box is a source
coordinate system, and the body mask provides the target mesh in that space.
"""
import json
from array import array
from pathlib import Path
import subprocess
import sys

CANVAS_WIDTH = 1024
LANDMARKS = dict(neck=252, shoulder=300, bust=385, waist=505, hips=620,
                 crotch=755, knee=1030, ankle=1430, foot=1500, wrist=748)
# Medium-avatar torso outline, in the existing 1024x1536 design canvas.
# Each row is (y, left shoulder/chest/waist/hem edge, right edge). These are
# torso-only anchors: the arms are deliberately excluded. Adjust these points
# when the base avatar art or its proportions change. Intermediate rows are
# interpolated smoothly, so this behaves as a piecewise affine torso mesh.
TORSO_ANCHORS = (
    (300, 337, 687),  # shoulder line
    (330, 358, 666),  # upper chest
    (365, 384, 640),  # bust top
    (385, 397, 627),  # fullest bust
    (420, 402, 622),  # underbust
    (455, 414, 610),  # ribcage
    (505, 430, 594),  # natural waist
    (545, 420, 604),  # lower waist
    (585, 394, 630),  # upper hip
    (620, 372, 652),  # hip / top-bottom transition
    (645, 365, 659),  # lower hem allowance
)
# Each profile selects its own body regions. Accessories use attachment points
# and intentionally keep their rigid shape.
PROFILES = {
    'crop': ('shoulder', 'bust', 'waist', 'hips'),
    'shirt': ('shoulder', 'bust', 'waist', 'hips'),
    'jacket': ('shoulder', 'bust', 'waist', 'hips'),
    'dress': ('shoulder', 'bust', 'waist', 'hips', 'knee'),
    'skirt': ('waist', 'hips', 'knee'),
    'jeans': ('waist', 'hips', 'crotch', 'knee', 'ankle'),
    'trousers': ('waist', 'hips', 'crotch', 'knee', 'ankle'),
    'shorts': ('waist', 'hips', 'crotch'),
    'shoes': ('ankle', 'foot'),
    'accessory': (),
}


def runs(alpha, threshold):
    spans = []
    start = None
    for x, opacity in enumerate(alpha):
        if opacity >= threshold:
            if start is None:
                start = x
        elif start is not None:
            spans.append((start, x-1))
            start = None
    if start is not None:
        spans.append((start, len(alpha)-1))
    return spans


def smooth(value):
    t = max(0., min(1., value))
    return t*t*(3-2*t)


def clamp(value, low, high):
    return max(low, min(high, value))


def torso_span(level, detected, category, waist_scale=1.0):
    """Return a torso-only span, clipped to the detected avatar silhouette.

    The central connected alpha run alone includes the arms at shoulder height,
    which was the source of the over-wide bodice. Landmark edges prevent that
    run from pulling garment sides out over the upper arms and ribs. A small
    category-specific allowance keeps relaxed garments from looking painted
    tightly onto the body.
    """
    if not detected:
        return None
    if level <= TORSO_ANCHORS[0][0] or level >= TORSO_ANCHORS[-1][0]:
        return None
    for index in range(1, len(TORSO_ANCHORS)):
        y0, left0, right0 = TORSO_ANCHORS[index - 1]
        y1, left1, right1 = TORSO_ANCHORS[index]
        if level <= y1:
            t = smooth((level - y0) / (y1 - y0))
            left = round(left0 + (left1 - left0) * t)
            right = round(right0 + (right1 - right0) * t)
            left = round(512 + (left - 512) * waist_scale)
            right = round(512 + (right - 512) * waist_scale)
            break
    allowance = {'crop': 4, 'shirt': 7, 'jacket': 10}.get(category, 0)
    left = max(detected[0], left - allowance)
    right = min(detected[1], right + allowance)
    return (left, right) if right - left >= 24 else None


def infer_sleeves(garment_alpha, width, height):
    """Infer sleeve wings from garment alpha instead of using garment height.

    Sleeved tops normally widen above the underarm relative to their central
    torso. Multiple components at shoulder rows are also a strong sleeve cue.
    This is a heuristic; unusual capes, ponchos and off-shoulder silhouettes
    should set ``sleeves`` explicitly in the input manifest.
    """
    central_widths = []
    upper_widths = []
    split_upper_rows = 0
    for row in range(height):
        spans = [span for span in runs(garment_alpha[row*width:(row+1)*width], 38)
                 if span[1] - span[0] >= 4]
        if not spans:
            continue
        level = row / max(1, height - 1)
        if .12 <= level <= .39:
            upper_widths.append(spans[-1][1] - spans[0][0] + 1)
            if len(spans) >= 3:
                split_upper_rows += 1
        elif .45 <= level <= .72:
            center = next((span for span in spans if span[0] <= width*.5 <= span[1]), None)
            if center:
                central_widths.append(center[1] - center[0] + 1)
    if not upper_widths or not central_widths:
        return False
    torso_width = sorted(central_widths)[len(central_widths)//2]
    shoulder_width = sorted(upper_widths)[int((len(upper_widths)-1)*.75)]
    return shoulder_width >= torso_width * 1.32 or split_upper_rows >= max(2, int(height*.015))


def mesh_point(source, body, strength, limit, allowance=0, cover=False):
    left, right = source
    span = right-left
    if span < 5:
        return None
    target_l = min(left, body[0]-allowance) if cover else body[0]-allowance
    target_r = max(right, body[1]+allowance) if cover else body[1]+allowance
    dst_l = left+clamp((target_l-left)*strength, -limit, limit)
    dst_r = right+clamp((target_r-right)*strength, -limit, limit)
    if not .78*span <= dst_r-dst_l <= 1.28*span:
        return None
    return left, right, dst_l, dst_r


def extend_outer_edges(rgba, out_width, height, padding, body, box, source_width):
    """Add a 4px silhouette envelope to garment's *outside* edges only.

    This closes tiny alpha/registration leaks over the avatar while leaving
    interior transparent cutouts (necklines, armholes and slits) untouched.
    Colors come from the nearest garment edge pixel, preserving its linework.
    """
    x, y, box_width, box_height = box
    alpha = rgba[3::4]
    body_alpha = body[3::4]
    buffer_px = max(1, round(4 * source_width / max(1, box_width)))
    for row in range(height):
        row_start = row * out_width
        spans = runs(alpha[row_start:row_start + out_width], 48)
        if not spans:
            continue
        global_y = round(y + row * box_height / max(1, height - 1))
        if not 0 <= global_y < 1536:
            continue
        for edge, direction, source_pixel in (
            (spans[0][0], -1, spans[0][0]),
            (spans[-1][1], 1, spans[-1][1]),
        ):
            edge_color = bytes(rgba[(row_start + source_pixel) * 4:(row_start + source_pixel) * 4 + 4])
            for distance in range(1, buffer_px + 1):
                dest = edge + direction * distance
                if not 0 <= dest < out_width:
                    break
                global_x = round(x + (dest - padding) * box_width / max(1, source_width))
                if not 0 <= global_x < CANVAS_WIDTH:
                    break
                body_opacity = body_alpha[global_y * CANVAS_WIDTH + global_x]
                if body_opacity < 80:
                    continue
                out = (row_start + dest) * 4
                rgba[out:out + 3] = edge_color[:3]
                rgba[out + 3] = max(rgba[out + 3], body_opacity)
    return rgba


def add_contact_shadow(rgba, out_width, height, padding, body, box, source_width):
    """Composite a soft, 18%-opacity, 2px-down shadow under the garment edge."""
    x, y, box_width, box_height = box
    body_alpha = body[3::4]
    alpha = rgba[3::4]
    kernel = (1, 4, 6, 4, 1)
    horizontal = bytearray(out_width * height)
    blurred = bytearray(out_width * height)
    for row in range(height):
        base = row * out_width
        for col in range(out_width):
            total = 0
            for k, weight in enumerate(kernel):
                xx = col + k - 2
                if 0 <= xx < out_width:
                    total += alpha[base + xx] * weight
            horizontal[base + col] = (total + 8) // 16
    for row in range(height):
        base = row * out_width
        for col in range(out_width):
            total = 0
            for k, weight in enumerate(kernel):
                yy = row + k - 2
                if 0 <= yy < height:
                    total += horizontal[yy * out_width + col] * weight
            blurred[base + col] = (total + 8) // 16

    shadow_colour = (30, 20, 25)
    for row in range(2, height):
        global_y = round(y + row * box_height / max(1, height - 1))
        if not 0 <= global_y < 1536:
            continue
        for col in range(out_width):
            shadow_alpha = round(blurred[(row - 2) * out_width + col] * .18)
            if shadow_alpha < 2:
                continue
            global_x = round(x + (col - padding) * box_width / max(1, source_width))
            if not 0 <= global_x < CANVAS_WIDTH:
                continue
            opacity = body_alpha[global_y * CANVAS_WIDTH + global_x]
            shadow_alpha = shadow_alpha * opacity // 255
            if shadow_alpha < 2:
                continue
            at = (row * out_width + col) * 4
            garment_alpha = rgba[at + 3]
            remaining = 255 - garment_alpha
            out_alpha = garment_alpha + shadow_alpha * remaining // 255
            if out_alpha == 0:
                continue
            for channel in range(3):
                under = shadow_colour[channel] * shadow_alpha * remaining // 255
                rgba[at + channel] = (rgba[at + channel] * garment_alpha + under) // out_alpha
            rgba[at + 3] = out_alpha
    return rgba


def fit_rgba(pixels, width, height, body, box, category, sleeves):
    """Inverse row mesh with alpha-weighted interpolation at garment edges."""
    x, y, box_width, box_height = box
    profile = [LANDMARKS[name] for name in PROFILES[category]]
    padding = max(4, round(width*.10))
    output_width = width+2*padding
    output = bytearray(output_width*height*4)
    garment_alpha = pixels[3::4]
    body_alpha = body[3::4]
    if sleeves is None or sleeves == 'auto':
        sleeves = infer_sleeves(garment_alpha, width, height)
    else:
        sleeves = bool(sleeves)
    waist_row = LANDMARKS['waist'] * CANVAS_WIDTH
    waist_runs = [span for span in runs(body_alpha[waist_row:waist_row+CANVAS_WIDTH], 160)
                  if span[0] <= 512 <= span[1]]
    # The waist row is torso-only in the base pose, unlike the joined shoulder
    # silhouette. Use it to adapt the landmark mesh to S/M/L body artwork.
    waist_scale = clamp((waist_runs[0][1] - waist_runs[0][0] + 1) / 165, .90, 1.25) if waist_runs else 1.0
    low = category in ('skirt', 'jeans', 'trousers', 'shorts', 'shoes')
    identity = array('f', range(-padding,width+padding))
    rows = []
    for row in range(height):
        level = y+row*box_height/max(1, height-1)
        body_row = round(level)*CANVAS_WIDTH
        target = [r for r in runs(body_alpha[body_row:body_row+CANVAS_WIDTH], 160) if r[1]-r[0] >= 12]
        authored = [r for r in runs(garment_alpha[row*width:(row+1)*width], 38) if r[1]-r[0] >= 5]
        mapped = []
        if profile and authored and target:
            def to_source(span):
                return tuple((point-x)*(width-1)/box_width for point in span)

            def anchor(piece, region, strength, limit, ease=0, cover=False):
                point = mesh_point(piece, to_source(region), strength, limit,
                                   ease*width/box_width, cover)
                if point:
                    mapped.append(point)

            detected_middle = next((s for s in target if s[0] <= 512 <= s[1]), None)
            middle = torso_span(level, detected_middle, category, waist_scale) if category in ('crop','shirt','jacket') else detected_middle
            if category in ('jeans','trousers','shorts','shoes') and len(target)==2 and len(authored)==2:
                for piece, limb in zip(authored, target):
                    anchor(piece, limb, .45, width*.06, 4 if category=='shoes' else 10, True)
            elif middle and (len(target)>=3 or low) and profile[0] <= level <= profile[-1]+50:
                torso = next((s for s in authored if s[0] <= width*.50 <= s[1]), None)
                if torso and torso[1]-torso[0]>width*.20:
                    # Stronger chest/waist anchors; ease toward the shoulder and
                    # hem so the neckline and lower edge retain their authored
                    # curves instead of being stretched as a rectangle.
                    strength = .58 if category in ('crop','shirt','jacket') else .32
                    strength *= smooth((level-profile[0])/30)*smooth((profile[-1]+50-level)/35)
                    anchor(torso, middle, strength, width*.08, 5 if category=='jacket' else 3, True)
            if category in ('shirt','jacket') and middle and 282 < level < 355:
                band = (authored[0][0], authored[-1][1])
                shoulder = to_source(middle)
                # Coverage must already reach both shoulders near this row.
                # This leaves intentional off-shoulder and open neckline gaps intact.
                if abs(band[0]-shoulder[0]) < width*.09 and abs(band[1]-shoulder[1]) < width*.09:
                    strength = smooth((level-282)/19)*smooth((355-level)/32)
                    anchor(band,middle,strength,width*.045,2,True)
            if sleeves and len(target)>=3 and len(authored)>=3 and 405<level<LANDMARKS['wrist']:
                strength = smooth((level-405)/85)*smooth((LANDMARKS['wrist']-level)/40)
                for piece, limb in [(authored[0],target[0]),(authored[-1],target[-1])]:
                    anchor(piece, limb, strength, width*.09, 5, True)
        if not mapped:
            rows.append(identity)
            continue
        # Keep stable points between the warped runs and preserve the intervening gaps.
        points = [(-padding, -padding), (width+padding-1, width+padding-1)]
        previous = -padding
        for left,right,dst_l,dst_r in sorted(mapped):
            if dst_l > previous:
                points.extend([(dst_l,left),(dst_r,right)])
                previous = dst_r
        points.sort()
        segment = 0
        coordinates = array('f')
        for dest in range(-padding, width+padding):
            while segment+1 < len(points)-1 and dest > points[segment+1][0]:
                segment += 1
            a,u = points[segment]
            b,v = points[segment+1]
            coordinates.append(u+(v-u)*(dest-a)/max(.001,b-a))
        rows.append(coordinates)
    # The arm and torso touch in some rows. Smooth the coordinate field
    # where the mask joins them so the texture cannot jump at that seam.
    radius = 13
    window = 2*radius+1
    rolling = [sum(rows[clamp(delta,0,height-1)][col] for delta in range(-radius,radius+1))
               for col in range(output_width)]
    for row in range(height):
        if row:
            leaving = rows[clamp(row-radius-1,0,height-1)]
            entering = rows[clamp(row+radius,0,height-1)]
            if leaving is not entering:
                rolling = [value+new-old for value,new,old in zip(rolling,entering,leaving)]
        if all(rows[clamp(row+delta,0,height-1)] is identity for delta in range(-radius,radius+1)):
            start = (row*output_width+padding)*4
            output[start:start+width*4] = pixels[row*width*4:(row+1)*width*4]
            continue
        for dest in range(output_width):
            src = rolling[dest]/window
            if src < 0 or src > width-1:
                continue
            first = int(src)
            second = min(width-1,first+1)
            frac = src-first
            p = (row*width+first)*4
            q = (row*width+second)*4
            wa = pixels[p+3]*(1-frac)
            wb = pixels[q+3]*frac
            opacity = wa+wb
            if opacity < 1:
                continue
            out = (row*output_width+dest)*4
            for channel in range(3):
                output[out+channel] = round((pixels[p+channel]*wa+pixels[q+channel]*wb)/opacity)
            output[out+3] = round(opacity)
    # Dense scanline correspondence is evaluated for every garment row above;
    # then close only the outside contour and add contact shading on avatar pixels.
    output = extend_outer_edges(output, output_width, height, padding, body, box, width)
    output = add_contact_shadow(output, output_width, height, padding, body, box, width)
    return output, output_width, padding


def main():
    config = json.load(sys.stdin)
    width, height = config['dimensions']
    pixels = Path(config['pixels']).read_bytes()
    for entry in config['sizes']:
        body = subprocess.check_output(['ffmpeg','-loglevel','error','-i',entry['body'],
                                       '-f','rawvideo','-pix_fmt','rgba','pipe:1'])
        fitted, stride, padding = fit_rgba(pixels,width,height,body,entry['box'],
                                           config['category'],config['sleeves'])
        subprocess.run(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgba',
                        '-s',f'{stride}x{height}','-i','pipe:0','-c:v','libwebp',
                        '-quality','82',entry['output']],input=fitted,check=True)
    print(max(4, round(width*.10)))


if __name__ == '__main__':
    main()
