"""Apply and preview the final fit adjustment for a single numbered top."""
import argparse
import base64
import re
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter1d

from envelope import spans


ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'assets/avatar-dress-up'
CONTINUATION = {14: '2gmwq6g57k', 24: 'gc11515652'}


def fit(number, art, body):
    y, x = np.indices(art.shape[:2], dtype=np.float32)
    alpha = art[:, :, 3]
    sample_x, sample_y = x.copy(), y.copy()
    if number == 33:
        # Extend the center panel as well as the tips of the hem.
        center = np.abs(x-512)
        for col in range(390, 635):
            rows = np.flatnonzero(alpha[420:645, col] > 175)
            if not rows.size:
                continue
            hem = rows[-1]+420
            weight = np.clip((120-center[:, col])/35, 0, 1)
            drop = np.clip(628-hem, 0, 110)*weight
            sample_y[:, col] = 420 + (y[:, col]-420)/(1+drop/max(hem-420, 32))
            sample_y[:420, col] = y[:420, col]
        sample_y = gaussian_filter1d(sample_y, 2.5, axis=1)
    elif number == 34:
        # Let the collar sit slightly farther onto each shoulder.
        offset = x-512
        area = np.exp(-((np.abs(offset)-68)/36)**2-((y-277)/47)**2)
        sample_x += np.sign(offset)*8*area
        sample_y -= 4*area
    elif number in (14, 24):
        # Anchor the cap to the visible slope of the avatar shoulder.
        cloth = alpha > 155
        skin = body[:, :, 3] > 130
        cap, shoulder = cloth.argmax(axis=0), skin.argmax(axis=0)
        side = np.abs(np.arange(alpha.shape[1])-512)
        active = (side > 63) & (side < 192) & (cap > 245) & (cap < 355)
        lift = gaussian_filter1d(np.where(active, np.clip(cap-shoulder+3, 0, 24), 0), 3)
        sample_y += lift*np.exp(-((y-cap)/57)**2)
    else:
        # Move the two sleeves independently so the cuffs follow actual wrists.
        offset = np.zeros_like(x)
        for row in range(425, 752):
            skin = spans(body[row, :, 3] > 130)
            fabric = spans(alpha[row] > 160)
            if len(skin) != 3 or len(fabric) < 2:
                continue
            for k in (0, -1):
                a, b = fabric[k]
                l, r = skin[k]
                if a <= 512 <= b or abs((a+b-l-r)/2) > 68:
                    continue
                left, right = min(a,l-3), max(b,r+3)
                side = slice(0, 512) if k == 0 else slice(512, None)
                edge = x[row, side]
                offset[row, side] = np.interp(edge, [0,left,right,1023], [0,a-left,b-right,0])
        sample_x += gaussian_filter1d(offset, 9, axis=0)
    pixels = art.astype(np.float32)/255
    pixels[:, :, :3] *= pixels[:, :, 3:4]
    result = cv2.remap(pixels, sample_x, sample_y, cv2.INTER_LINEAR)
    result[:, :, :3] /= np.maximum(result[:, :, 3:4], 1e-6)
    fitted = np.uint8(np.clip(result*255+.5, 0, 255))
    return clean_wrap_sleeves(fitted) if number == 23 else fitted


def clean_wrap_sleeves(art):
    """Soften isolated dark nicks without removing the ink at the silhouette."""
    result = art.copy()
    solid = art[:, :, 3] > 230
    gray = cv2.cvtColor(art[:, :, :3], cv2.COLOR_BGR2GRAY)
    light = (gray > 145) & solid
    near_interior = cv2.dilate(light.astype(np.uint8), np.ones((13,13), np.uint8)) > 0
    target = np.zeros_like(solid)
    for row in range(457, 655):
        runs = spans(solid[row])
        if len(runs) < 2:
            continue
        a, b = runs[0][0], runs[-1][1]
        target[row, a+2:a+14] = True
        target[row, b-13:b-1] = True
    target &= solid & near_interior & (gray < 139)
    if target.any():
        result[:, :, :3] = cv2.inpaint(art[:, :, :3].copy(), target.astype(np.uint8), 4, cv2.INPAINT_TELEA)
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('number', type=int, choices=[33,34,24,14])
    parser.add_argument('preview', type=Path)
    args = parser.parse_args()
    number = args.number
    sizes = ['small', 'medium'] if number in (14, 24) else ['small', 'medium', 'large']
    preview = Image.new('RGB', (330*len(sizes), 630), '#f6e6ef')
    labels = ImageDraw.Draw(preview)
    for i, size in enumerate(sizes):
        body = cv2.imread(str(ASSETS / f'tube-base-{size}.webp'), -1)
        if number in CONTINUATION:
            path = ASSETS/'temu-tops'/f'temu-top-{CONTINUATION[number]}-{size}.svg'
            svg = path.read_text()
            payload = re.search(r'base64,([^"]+)', svg).group(1)
            art = cv2.imdecode(np.frombuffer(base64.b64decode(payload), np.uint8), -1)
        else:
            path = ASSETS/'studio-finds'/f'{number}-{size}.webp'
            art = cv2.imread(str(path), -1)
        fixed = fit(number, art, body)
        ok, data = cv2.imencode('.webp', fixed, [cv2.IMWRITE_WEBP_QUALITY, 95])
        if not ok:
            raise IOError(path)
        if number in CONTINUATION:
            path.write_text(svg.replace(payload, base64.b64encode(data).decode()))
        else:
            path.write_bytes(data.tobytes())
        for j, layer in enumerate((art, fixed)):
            frame = Image.new('RGBA', (1024,1536), '#f6e6ef')
            for image in (body, layer):
                frame.alpha_composite(Image.fromarray(cv2.cvtColor(image, cv2.COLOR_BGRA2RGBA)))
            preview.paste(frame.crop((150,215,874,850)).resize((330,290)).convert('RGB'), (i*330,j*315+23))
            labels.text((i*330+10,j*315+5), f'#{number} {size} '+('before' if j == 0 else 'after'), fill='#3b2430')
    preview.save(args.preview)


if __name__ == '__main__':
    main()
