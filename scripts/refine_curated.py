"""Local fit adjustments for numbered curated tops, on the 1024x1536 pose."""
import base64
import io
import sys
from pathlib import Path

import cv2
import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.ndimage import distance_transform_edt
from envelope import spans

# Torso shaping begins below the underarm. Ease is in avatar pixels per side.
EASE = {9: 3, 13: 6, 14: 3, 18: 2, 20: 5, 21: 4, 22: 5, 23: 3}


def seal_outer_skin_edges(image, body, number):
    """Extend nearby cloth over only the avatar's outer skin contour.

    This closes the thin skin slivers left by raster resampling without
    filling necklines, shoulder cutouts, or the open area below a garment.
    """
    rgba = image.copy()
    h, w = rgba.shape[:2]
    cloth = rgba[:, :, 3] > 220
    skin = body[:, :, 3] > 110
    # Extend only inward from the body contour, hiding avatar outlines beneath
    # the fabric without painting a fringe into the transparent background.
    additions = np.zeros((h, w), dtype=np.uint8)
    first_row = 390 if number == 13 else 320
    last_row = 416 if number == 21 else 766  # Preserve the short-sleeve edge.
    # Pull color from a few pixels inside the cloth, past its dark outline.
    interior = cv2.erode(cloth.astype(np.uint8), np.ones((7, 7), np.uint8)) > 0
    if not interior.any():
        interior = cloth
    _, nearest = distance_transform_edt(~interior, return_indices=True)
    for y in range(first_row, min(last_row, h)):
        if not cloth[y].any():
            continue
        for left, right in spans(skin[y]):
            for edge, sign in ((left, -1), (right, 1)):
                lo, hi = max(0, edge - 14), min(w, edge + 15)
                if not cloth[y, lo:hi].any():
                    continue
                # Cover the skin edge and overlap 12 px inward beneath cloth.
                for delta in range(0, 13):
                    alpha = 255
                    x = edge + delta if sign < 0 else edge - delta
                    if 0 <= x < w:
                        additions[y, x] = max(additions[y, x], alpha)
    add = additions > rgba[:, :, 3]
    if add.any():
        rgba[add, :3] = rgba[nearest[0][add], nearest[1][add], :3]
        rgba[:, :, 3] = np.maximum(rgba[:, :, 3], additions)
    # A light alpha-only pass removes single-pixel stair steps; restore opaque
    # coverage on the avatar contour so the cleanup cannot reopen skin gaps.
    source_alpha = rgba[:, :, 3].copy()
    softened = cv2.GaussianBlur(source_alpha, (5, 5), .8)
    outside_skin = body[:, :, 3] <= 110
    softened[outside_skin] = np.minimum(softened[outside_skin], source_alpha[outside_skin])
    rgba[:, :, 3] = np.maximum(softened, np.where(additions >= 225, 255, 0).astype(np.uint8))
    return rgba


def cover_piece23_bust(image, body):
    """Cover skin showing through the wrap's two bust-side seams."""
    rgba = image.copy()
    h, w = rgba.shape[:2]
    alpha = rgba[:, :, 3]
    skin = body[:, :, 3] > 110
    # Seal just the skin pixels in each triangular underarm opening. Leave the
    # center V neckline and all transparent background outside the body alone.
    for y in range(392, min(432, h)):
        runs = spans(skin[y])
        torso = next((run for run in runs if run[0] < w//2 < run[1]), None)
        if torso is None:
            continue
        half = w//2 - torso[0]
        side_center = torso[0] + int(.38 * half)
        for cx in (side_center, w - 1 - side_center):
            lo, hi = max(0, cx-12), min(w, cx+13)
            xs = np.arange(lo, hi)
            rgb = rgba[y, :, :3].astype(np.float32)
            dark = rgb.mean(axis=1) < 112
            target = skin[y, lo:hi] & ((alpha[y, lo:hi] < 255) | dark[lo:hi])
            xs = xs[target]
            if not xs.size:
                continue
            samples = []
            for a, b in ((cx-22, cx-14), (cx+14, cx+22)):
                a, b = max(0, a), min(w, b)
                valid = (alpha[y, a:b] > 220) & (rgb[a:b].mean(axis=1) >= 112)
                color = np.median(rgb[a:b][valid], axis=0) if valid.any() else np.array([190, 174, 205])
                samples.append(color)
            t = np.clip((xs-cx+12)/24, 0, 1)[:, None]
            rgba[y, xs, :3] = np.uint8(samples[0][None, :]*(1-t) + samples[1][None, :]*t)
            rgba[y, xs, 3] = 255
    return rgba


def repair_piece23_sleeves(image, body):
    """Fill small sleeve nicks and cover skin within the sleeve panels."""
    result = image.copy()
    alpha = result[:, :, 3]
    opaque = alpha > 232
    skin = body[:, :, 3] > 95
    ellipse = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (29, 39))
    closed = cv2.morphologyEx(opaque.astype(np.uint8), cv2.MORPH_CLOSE, ellipse) > 0
    distance = distance_transform_edt(~opaque)
    sleeves = np.zeros_like(opaque)
    mid = alpha.shape[1] // 2
    for y in range(285, 747):
        runs = spans(skin[y])
        if not runs:
            continue
        if len(runs) == 3:
            for a, b in (runs[0], runs[-1]):
                sleeves[y, max(0,a-18):b+19] = True
        elif y < 435:
            a, b = runs[0][0], runs[-1][1]
            sleeves[y, max(0,a-18):min(a+89,mid-65)] = True
            sleeves[y, max(b-88,mid+65):b+19] = True
    fill = sleeves & ~opaque & (closed | (skin & (distance <= 12)))
    interior = cv2.erode(opaque.astype(np.uint8), np.ones((9,9), np.uint8)) > 0
    _, fabric = distance_transform_edt(~interior, return_indices=True)
    result[fill, :3] = result[fabric[0][fill], fabric[1][fill], :3]
    alpha[fill] = 255
    return result


def close_large23_side_seams(image, body):
    """Close narrow transparent joins between the bust panel and sleeves on the large pose."""
    h, w = image.shape[:2]
    body_runs = spans(body[420, :, 3] > 110)
    torso = next((run for run in body_runs if run[0] < w//2 < run[1]), None)
    if torso is None or torso[1] - torso[0] < 375:
        return image
    rgba = image.copy()
    alpha = rgba[:, :, 3]
    solid = (alpha > 220).astype(np.uint8)
    closed = cv2.morphologyEx(solid, cv2.MORPH_CLOSE,
                              cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))) > 0
    _, nearest = distance_transform_edt(~(solid > 0), return_indices=True)
    sleeve_zone = np.zeros((h, w), dtype=bool)
    sleeve_zone[400:780, :410] = True
    sleeve_zone[400:780, 614:] = True
    fill = closed & sleeve_zone & (alpha < 220)
    if fill.any():
        rgba[fill, :3] = rgba[nearest[0][fill], nearest[1][fill], :3]
        rgba[:, :, 3][fill] = 255
    for y in range(410, min(490, h)):
        pieces = spans(rgba[y, :, 3] > 220)
        center = next((p for p in pieces if p[0] <= w//2 <= p[1]), None)
        if center is None:
            continue
        for neighbor in (max((p for p in pieces if p[1] < w//2), key=lambda p:p[1], default=None),
                         min((p for p in pieces if p[0] > w//2), key=lambda p:p[0], default=None)):
            if neighbor is None:
                continue
            if neighbor[1] < w//2:
                a, b = neighbor[1]+1, center[0]
            else:
                a, b = center[1]+1, neighbor[0]
            if 0 < b-a <= 8:
                left_color = rgba[y, a-1, :3].astype(np.float32)
                right_color = rgba[y, b, :3].astype(np.float32)
                for x in range(a, b):
                    t = (x-a+1)/(b-a+1)
                    rgba[y, x, :3] = np.uint8(left_color*(1-t)+right_color*t)
                    rgba[y, x, 3] = 255
    return rgba


def seal_cuff_openings(image, body):
    """Close small gaps where the fabric crosses the wrist, above the hand."""
    result = image.copy()
    alpha = result[:, :, 3]
    opaque = alpha > 215
    skin = body[:, :, 3] > 120
    mask = np.zeros_like(opaque)
    for side in (0, -1):
        for y in range(704, 744):
            a,b = spans(skin[y])[side]
            row = slice(a,b+1)
            if opaque[y, max(0,a-3):b+4].any():
                mask[y,row] = ~opaque[y,row]
    interior = cv2.erode(opaque.astype(np.uint8), np.ones((5,5), np.uint8)) > 0
    _, nearest = distance_transform_edt(~interior, return_indices=True)
    result[mask,:3] = result[nearest[0][mask],nearest[1][mask],:3]
    alpha[mask] = 255
    return result


def wrap_wrist_cuffs(image, body, number):
    """Register each cuff to its wrist and adjust the olive sleeve contours."""
    h, w = image.shape[:2]
    yy, xx = np.indices((h,w), dtype=np.float32)
    mid = w//2
    skin = body[:, :, 3] > 145
    px = image.astype(np.float32)/255
    px[:, :, :3] *= px[:, :, 3:4]
    map_y = yy.copy()
    for side, columns in enumerate((slice(0,mid-110), slice(mid+110,w))):
        rows = np.flatnonzero((image[:, columns, 3] > 185).sum(axis=1) >= 5)
        if not rows.size or rows[-1] < 685:
            continue
        end = rows[-1]
        widths = []
        for row in range(728,744):
            parts = spans(skin[row])
            a,b = parts[0 if side == 0 else -1]
            widths.append(b-a)
        wrist = 728 + int(np.argmin(widths))
        target = wrist + 10
        depth = np.clip((yy[:, columns]-645)/(target-645), 0, 1)
        map_y[:, columns] += (end-target)*depth
    px = cv2.remap(px, xx, map_y, cv2.INTER_LINEAR)

    offsets = np.zeros_like(xx)
    for y in range(398 if number == 13 else 635, 765):
        ink = spans(px[y, :, 3] > .53)
        body_parts = spans(skin[y])
        if not ink or not body_parts:
            continue
        for side in (0,1):
            a,b = ink[0 if side == 0 else -1]
            l,r = body_parts[0 if side == 0 else -1]
            cols = slice(0,mid) if side == 0 else slice(mid,w)
            if a <= mid <= b or l <= mid <= r:
                if number == 13 and y < 470:
                    edge = a if side == 0 else b
                    target = min(edge,l-3) if side == 0 else max(edge,r+3)
                    nodes = [0,target,mid] if side == 0 else [mid,target,w-1]
                    offsets[y,cols] = np.interp(xx[y,cols],nodes,[0,edge-target,0])
                continue
            if abs((a+b-l-r)/2) > 58:
                continue
            weight = np.clip((y-635)/60,0,1)
            if number == 13:
                weight = max(weight, .88)
            target_left = l-4 if number != 13 or y >= 680 else min(a,l-4)
            target_right = r+4 if number != 13 or y >= 680 else max(b,r+4)
            left = a + weight*(target_left-a)
            right = b + weight*(target_right-b)
            if right-left > 6:
                offsets[y,cols] = np.interp(xx[y,cols],[0,left,right,w-1],[0,a-left,b-right,0])
    px = cv2.remap(px,xx+gaussian_filter1d(offsets,4,axis=0),yy,cv2.INTER_LINEAR)
    px[:, :, :3] /= np.maximum(px[:, :, 3:4], 1e-7)
    return seal_cuff_openings(np.uint8(np.clip(px*255+.5,0,255)), body)


def refine(image, body, number, size=None):
    if number not in EASE:
        return wrap_wrist_cuffs(image, body, number) if number == 12 else image
    h,w = image.shape[:2]
    yy,xx = np.indices((h,w),dtype=np.float32)
    fabric = image.astype(np.float32)/255
    fabric[:,:,:3] *= fabric[:,:,3:4]
    # Lower only the pink cuffs. Keep the wrap, tie and waist at their authored heights.
    if number == 23:
        sy = yy - 54*np.clip((yy-485)/315,0,1)*np.clip((abs(xx-w/2)-115)/60,0,1)
        fabric = cv2.remap(fabric,xx,sy.astype('float32'),cv2.INTER_LINEAR)
    dx = np.zeros_like(xx)
    for y in range(275,815):
        ink = spans(fabric[y,:,3]>.42)
        skin = spans(body[y,:,3]>110)
        if not ink or not skin: continue
        src=[0,w//2,w-1]; dst=src.copy()
        def add(a,b):
            if a not in src:
                src.append(a)
                dst.append(b)
        center = next((s for s in ink if s[0]<=512<=s[1]),None)
        trunk = next((s for s in skin if s[0]<=512<=s[1]),None)
        if center and trunk and len(skin)>=3 and center[1]-center[0]>95:
            t=np.clip((y-425)/36,0,1)*np.clip((center[1]-center[0]-95)/65,0,1)
            for k,d in [(0,-1),(1,1)]:
                a=center[k]
                add(a,a+t*np.clip(trunk[k]+d*EASE[number]-a,-28,28))
        for k,d in [(0,-1),(1,1)]:
            sleeve=ink[0 if k==0 else -1]
            arm=skin[0 if k==0 else -1]
            if sleeve==center or len(skin)<3 or sleeve[1]-sleeve[0]<15: continue
            if abs(np.mean(arm)-np.mean(sleeve))>65: continue
            ease=3 if number==14 else (7 if number in [13,20,22] else (4 if number in [21,23] else 2))
            blend=np.clip((y-428)/72,0,1) * (1 if number in [18,23] else .62)
            for edge in (0,1):
                a=sleeve[edge]
                add(a,a+blend*np.clip(arm[edge]+(-1,1)[edge]*ease-a,-40,40))
        ix=np.argsort(src)
        u=np.array(src)[ix]; v=np.array(dst)[ix]
        if np.all(np.diff(v)>0): dx[y]=np.interp(xx[y],v,u)-xx[y]
    warped=cv2.remap(fabric,xx+gaussian_filter1d(dx,10,axis=0),yy,cv2.INTER_LINEAR)
    if number==23:
        # The thumb is on the inward side of each palm in this frontal pose.
        for k in (0,1):
            row=spans(body[783,:,3]>110)
            hand=row[0 if k==0 else -1]
            cx=hand[1]-6 if k==0 else hand[0]+6
            hole=np.zeros((h,w),np.uint8)
            cv2.ellipse(hole,(cx,783),(5,13),(-12,12)[k],0,360,255,-1,cv2.LINE_AA)
            warped *= (1-hole[:,:,None].astype(np.float32)/255)
    warped[:,:,:3]/=np.maximum(warped[:,:,3:4],1.e-7)
    result = np.uint8(np.clip(warped*255+.5,0,255))
    if number in (13,14,21,23):
        result = seal_outer_skin_edges(result, body, number)
    if number == 23:
        result = cover_piece23_bust(result, body)
        result = close_large23_side_seams(result, body)
        result = repair_piece23_sleeves(result, body)
    if number == 18 or (number == 13 and size in ('small','medium')):
        result = wrap_wrist_cuffs(result, body, number)
    return result


if __name__=='__main__':
    # Standalone vector crochet top uses the same torso contour as raster tops.
    import resvg_py
    f,bodypath=sys.argv[1:]
    path=Path(f)
    png=resvg_py.svg_to_bytes(svg_string=path.read_text())
    raster=cv2.imdecode(np.frombuffer(png,np.uint8),cv2.IMREAD_UNCHANGED)
    out=refine(raster,cv2.imread(bodypath,-1),9)
    ok,webp=cv2.imencode('.webp',out,[cv2.IMWRITE_WEBP_QUALITY,86])
    if not ok: raise IOError(f)
    path.write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1536"><image width="1024" height="1536" href="data:image/webp;base64,'+base64.b64encode(webp).decode()+'"/></svg>')
