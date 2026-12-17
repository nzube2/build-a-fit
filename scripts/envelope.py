"""Fit Build a Fit tops offline. Inputs are straight-alpha RGBA, front pose.
CLI: python scripts/envelope.py body.webp top.png worn.png --box X Y W H
The box registers the cropped artwork's neckline, cuffs and hem on the avatar.
Dependencies: numpy, scipy, scikit-image, opencv-python-headless.
"""
import argparse
import cv2
import numpy as np

from skimage.transform import PiecewiseAffineTransform

STEP = 12
BUFFER = 4


def spans(row):
    transitions = np.flatnonzero(np.diff(np.r_[False, row, False]))
    return [(int(a), int(b - 1)) for a, b in transitions.reshape(-1, 2) if b-a >= 3]


def anatomy(mask):
    """Observed arm/torso gaps locate the inner seams. Above each armpit
    the shared silhouette has no inner boundary; continue the first seam."""
    h, w = mask.shape
    mid = w // 2
    rows = [spans(row) for row in mask]
    seams = np.full((h, 2), np.nan)
    for y, runs in enumerate(rows):
        torso = next(((l,r) for l,r in runs if l <= mid <= r), None)
        if torso:
            for side in (0, 1):
                if any((r < torso[0] if side == 0 else l > torso[1]) for l,r in runs):
                    seams[y,side] = torso[side]
    for side in (0, 1):
        valid = np.flatnonzero(np.isfinite(seams[:,side]))
        if not valid.size:
            raise ValueError("Body mask must contain a separated arm on each side")
        seams[:,side] = np.interp(np.arange(h), valid, seams[valid,side])
    return rows, seams


def fit(body, art, box, sleeve='auto', skin=None):
    h,w = body.shape[:2]
    x,y,bw,bh = map(int, map(round, box))
    if min(bw,bh)<2 or x<0 or y<0 or x+bw>w or y+bh>h:
        raise ValueError("Garment registration box lies outside the avatar")
    # Premultiply before either resampling step to avoid matte fringes.
    cloth = art.astype(np.float32)/255
    cloth[:,:,:3] *= cloth[:,:,3:4]
    canvas = np.zeros((h,w,4), np.float32)
    canvas[y:y+bh,x:x+bw] = cv2.resize(cloth,(bw,bh))
    mask = body[:,:,3]>127
    if mask.all():
        raise ValueError("Use the transparent body sprite without the background")
    rows,seams = anatomy(mask)
    fabric = canvas[:,:,3]>.45
    # Per-side sleeve evidence: sustained fabric over the arm's midpoint.
    arm_hits = [[],[]]
    for j in range(y,y+bh):
        if not rows[j]: continue
        for side,outer in enumerate((rows[j][0][0],rows[j][-1][1])):
            if abs(outer-seams[j,side])>20 and fabric[j,int((outer+seams[j,side])/2)]:
                arm_hits[side].append(j)
    cuffs = [max(a) if len(a)>=12 and sleeve!='none' else -1 for a in arm_hits]
    source, target = [], []
    grid = np.arange(w)
    for j in sorted(set([0,h-1,y,y+bh-1,*range(y,y+bh,STEP)])):
        runs = spans(fabric[j])
        controls = {0:0., w-1:float(w-1)}
        if rows[j] and runs:
            for side,edge in enumerate((0,1)):
                direction = 2*side-1
                pieces = runs if side==0 else runs[::-1]
                body_runs = rows[j] if side==0 else rows[j][::-1]
                outer = body_runs[0][edge]
                seam = seams[j,side]
                tip = pieces[0][edge]
                # Retain the collar opening, narrow straps, bows and hem tips.
                # Only widen a panel that approaches the anatomical boundary.
                sleeved = j<=cuffs[side] and direction*(tip-seam)>5
                boundary = outer if sleeved else seam
                if abs(tip-boundary)<max(18,bw*.16) and direction*(boundary-tip)>-BUFFER:
                    controls[tip] = np.clip(boundary+direction*BUFFER,1,w-2)
                if sleeved and len(pieces)>1 and len(body_runs)>1:
                    inner = pieces[0][1-edge]
                    if direction*(inner-w/2)>0 and direction*(body_runs[0][1-edge]-w/2)>0:
                        controls[inner] = inner-direction*max(0,direction*(inner-body_runs[0][1-edge])+BUFFER)
                        torso_edge = pieces[1][edge]
                        if pieces[1][0]<=w/2<=pieces[1][1]:
                            controls[torso_edge] = torso_edge+direction*max(0,direction*(seam-torso_edge)+BUFFER)
            controls[w//2] = float(w//2)
        keys = np.array(sorted(controls))
        dest = np.array([controls[k] for k in keys])
        # Limit displacement only when necessary to keep neighboring seams ordered.
        factor = 1.
        for ds,dt in zip(np.diff(keys),np.diff(dest)):
            if dt < .15*ds:
                factor = min(factor,.85*ds/(ds-dt))
        dest = keys + factor*(dest-keys)
        nodes = np.unique(np.r_[keys,np.arange(0,w,48)])
        source.extend(zip(nodes,np.full(nodes.size,j)))
        target.extend(zip(np.interp(nodes,keys,dest),np.full(nodes.size,j)))
    # Delaunay in destination space. Evaluate the inverse affine maps triangle
    # by triangle, avoiding an entire canvas scan for each simplex.
    mesh = PiecewiseAffineTransform.from_estimate(np.asarray(target), np.asarray(source))
    mx,my = np.meshgrid(grid.astype('float32'),np.arange(h,dtype='float32'))
    query = np.stack((mx[y:y+bh],my[y:y+bh]),axis=-1)
    ids = mesh._tesselation.find_simplex(query)
    matrices = np.array([affine.params[:2] for affine in mesh.affines])
    uv = np.einsum('...ij,...j->...i', matrices[ids,:,:2], query) + matrices[ids,:,2]
    mx[y:y+bh],my[y:y+bh] = uv[:,:,0],uv[:,:,1]
    warped = cv2.remap(canvas,mx,my,cv2.INTER_LINEAR)
    alpha = warped[:,:,3]
    shadow = np.zeros_like(alpha)
    shadow[2:] = .18*cv2.GaussianBlur(alpha,(0,0),2)[:-2]
    shadow *= (body[:,:,3] if skin is None else skin)/255.
    # A translucent black layer multiplies the underlying skin by (1-shadow).
    combined = alpha + (1-alpha)*shadow
    warped[:,:,:3] /= np.maximum(combined[:,:,None],1e-8)
    warped[:,:,3] = combined
    return np.rint(255*np.clip(warped,0,1)).astype('uint8')


if __name__ == '__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for name in ('body','garment','output'): p.add_argument(name)
    p.add_argument('--box',type=int,nargs=4,required=True)
    p.add_argument('--sleeve',choices=['auto','none'],default='auto')
    args=p.parse_args()
    def read(path):
        img=cv2.imread(path,cv2.IMREAD_UNCHANGED)
        if img is None or img.ndim!=3 or img.shape[2]!=4:
            raise ValueError(f"Expected transparent RGBA sprite: {path}")
        return img
    if not cv2.imwrite(args.output,fit(read(args.body),read(args.garment),args.box,args.sleeve),[cv2.IMWRITE_WEBP_QUALITY,82]):
        raise IOError(args.output)

