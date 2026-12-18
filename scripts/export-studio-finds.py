"""Bake numbered finds from original transparent artwork. Run with the source directory."""
import sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw
from envelope import fit, spans
from studio_fit_adjustments import adjust
from scipy.ndimage import gaussian_filter1d

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'assets/avatar-dress-up'
OUTPUT = ASSETS / 'studio-finds'
# File, wardrobe number, collar height, shoulder/sleeve spread, hem/cuff depth, sleeve mode.
FITS = [
    (1,27,239,402,380,'auto'), (2,28,243,405,362,'auto'),
    (3,29,264,302,374,'none'), (4,30,241,253,355,'none'),
    (6,32,227,358,360,'none'),
    (7,33,243,337,408,'none'), (8,34,259,612,505,'auto'),
    (10,35,266,247,329,'none'), (11,36,256,374,282,'auto'),
]


def cutout(path):
    art=cv2.imread(str(path), cv2.IMREAD_UNCHANGED)
    alpha=art[:,:,3]
    _, labels, stats, _=cv2.connectedComponentsWithStats((alpha>85).astype('uint8'))
    keep=(labels==1+np.argmax(stats[1:,4])).astype('uint8')
    alpha *= cv2.dilate(keep,np.ones((5,5),np.uint8))
    x,y,w,h=cv2.boundingRect(alpha)
    return art[y:y+h,x:x+w].copy()


def align_sleeves(garment, body):
    # Map both sides of each sleeve to the independently posed forearm.
    rows, cols = np.indices(garment.shape[:2],dtype=np.float32)
    offset = np.zeros_like(cols)
    for y in range(420,756):
        fabric = spans(garment[y,:,3]>120)
        skin = spans(body[y,:,3]>120)
        if len(skin)<3 or len(fabric)<2:
            continue
        src,dst = [0,512,1023],[0,512,1023]
        for k in (0,-1):
            left,right = fabric[k]
            if left<512<right or right-left<8 or right-left>110: continue
            l,r=skin[k]
            src.extend([left,right])
            dst.extend([l-3,r+3])
        if len(fabric)==3:
            src.extend(fabric[1])
            dst.extend((skin[1][0]-2,skin[1][1]+2))
        order=np.argsort(src)
        u,v=np.array(src)[order],np.array(dst)[order]
        if np.all(np.diff(v)>0):
            weight = np.clip((y-430)/95,0,1)
            offset[y]=weight*np.clip(np.interp(cols[y],v,u)-cols[y],-22,22)
    rgba=garment.astype(np.float32)/255
    rgba[:,:,:3]*=rgba[:,:,3:4]
    rgba=cv2.remap(rgba,cols+gaussian_filter1d(offset,15,axis=0),rows,cv2.INTER_LINEAR)
    rgba[:,:,:3]/=np.maximum(rgba[:,:,3:4],1e-6)
    return np.uint8(np.clip(rgba*255+.5,0,255))


def export(folder):
    OUTPUT.mkdir(exist_ok=True)
    sheet=Image.new('RGB',(6*145,5*177),'#eedce4')
    for i,(source,number,y,width,height,sleeve) in enumerate(FITS):
        art=cutout(folder/f'{source}.png')
        thumb=Image.fromarray(cv2.cvtColor(art,cv2.COLOR_BGRA2RGBA))
        thumb.thumbnail((160,160),Image.Resampling.LANCZOS)
        thumb.save(OUTPUT/f'{number}-thumb.webp',quality=86)
        if source==6:
            # Remove the back of the upright collar from the worn layer.
            polygon=np.array([(415,134),(430,123),(498,115),(570,118),(607,127),(611,134),(594,150),(567,163),(554,178),(550,247),(477,249),(472,180),(463,167),(435,153)])-[170,110]
            cv2.fillPoly(art,[polygon.astype('int32')],(0,0,0,0))
        for k,(size,factor) in enumerate([('small',.94),('medium',1),('large',1.09)]):
            body=cv2.imread(str(ASSETS/f'tube-base-{size}.webp'),-1)
            w=round(width*factor)
            garment=fit(body,art,((1024-w)//2,y,w,height),sleeve)
            garment=adjust(garment,body,number)
            out=OUTPUT/f'{number}-{size}.webp'
            if not cv2.imwrite(str(out),garment,[cv2.IMWRITE_WEBP_QUALITY,87]):
                raise IOError(out)
            b=Image.open(ASSETS/f'tube-base-{size}.webp').convert('RGBA')
            b.alpha_composite(Image.open(ASSETS/f'dressed-torso-{size}.webp'),(340,345))
            b.alpha_composite(Image.open(out))
            tile=b.crop((200,205,825,890)).resize((143,157),Image.Resampling.LANCZOS)
            pos=((i%2*3+k)*145,i//2*177)
            ImageDraw.Draw(sheet).text(pos,f'#{number} {size}',fill='#321524')
            sheet.paste(tile,(pos[0],pos[1]+14),tile)
    sheet.save(ROOT/'character-concepts/studio-finds-fit.jpg',quality=93)


if __name__=='__main__':
    export(Path(sys.argv[1]))
