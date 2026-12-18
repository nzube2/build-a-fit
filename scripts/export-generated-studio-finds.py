"""Trace the generated fit previews and export the wearable top."""
import argparse
import runpy
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from studio_fit_adjustments import adjust

studio = runpy.run_path(str(Path(__file__).with_name('export-studio-finds.py')))
root, assets, output = (studio[key] for key in ('ROOT', 'ASSETS', 'OUTPUT'))
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--size', choices=('small', 'medium', 'large'))
selected_size = parser.parse_args().size

# Artwork coordinates in the generated previews, following the ink outline.
outlines = {
    36: [(416,165),(394,177),(364,187),(322,197),(286,207),(261,230),
         (247,257),(238,289),(228,316),(260,333),(295,346),(317,355),
         (322,387),(339,412),(354,458),(372,492),(369,515),(371,539),
         (413,547),(471,554),(535,555),(599,550),(649,540),(644,515),
         (646,490),(661,454),(676,414),(693,388),(698,354),(732,343),
         (765,330),(789,316),(777,286),(765,251),(748,226),(720,207),
         (686,198),(646,188),(618,176),(601,164),(592,183),(572,200),
         (542,212),(509,217),(480,214),(450,205),(427,186)],
}

for _, number, y, width, height, sleeve in studio['FITS']:
    if number not in outlines:
        continue
    path = root / 'character-concepts/studio-finds-generated' / f'{number}.png'
    rgb = cv2.imread(str(path))
    if rgb is None:
        raise FileNotFoundError(path)
    mask = np.zeros(rgb.shape[:2], np.uint8)
    cv2.fillPoly(mask, [np.array(outlines[number], np.int32)], 255, cv2.LINE_AA)
    x, top, w, h = cv2.boundingRect(mask)
    art = np.dstack((rgb, mask))[top:top+h, x:x+w].copy()
    thumb = Image.fromarray(cv2.cvtColor(art, cv2.COLOR_BGRA2RGBA))
    thumb.thumbnail((160, 160), Image.Resampling.LANCZOS)
    if not selected_size:
        thumb.save(output / f'{number}-thumb.webp', quality=92)
    for size, scale in [('small', .94), ('medium', 1), ('large', 1.09)]:
        if selected_size and size != selected_size:
            continue
        if number == 36 and size == 'large':
            scale = 1.045
        body = cv2.imread(str(assets / f'tube-base-{size}.webp'), -1)
        fitted_width = round(width * scale)
        garment = studio['fit'](body, art, ((1024-fitted_width)//2, y, fitted_width, height), sleeve)
        garment = adjust(garment, body, number)
        target = output / f'{number}-{size}.webp'
        if not cv2.imwrite(str(target), garment, [cv2.IMWRITE_WEBP_QUALITY, 94]):
            raise IOError(target)
