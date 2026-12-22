"""Cut out a centered garment photo with a textured backdrop for avatar prep.

Usage: python scripts/prepare-garment-photo.py input.png output.png
The source photo is preserved; only the output receives a transparent mask.
"""
import argparse
from pathlib import Path

import cv2
import numpy as np


def garment_cutout(source: Path) -> np.ndarray:
    image = cv2.imread(str(source), cv2.IMREAD_UNCHANGED)
    if image is None:
        raise ValueError(f"Could not read image: {source}")
    if image.ndim != 3 or image.shape[2] not in (3, 4):
        raise ValueError("Expected an RGB or RGBA garment photo")
    if image.shape[2] == 4:
        bgr = image[:, :, :3]
        source_alpha = image[:, :, 3]
    else:
        bgr = image
        source_alpha = np.full(image.shape[:2], 255, dtype=np.uint8)

    h, w = bgr.shape[:2]
    margin = max(8, round(min(h, w) * .018))
    if min(h, w) <= 2 * margin + 20:
        raise ValueError("Image is too small for automatic foreground extraction")

    # The clothing is centered and separated from the image edge. GrabCut
    # learns the textured background from the outer band instead of requiring
    # a flat-color backdrop.
    mask = np.full((h, w), cv2.GC_PR_FGD, dtype=np.uint8)
    mask[:margin, :] = cv2.GC_BGD
    mask[-margin:, :] = cv2.GC_BGD
    mask[:, :margin] = cv2.GC_BGD
    mask[:, -margin:] = cv2.GC_BGD
    rect = (margin, margin, w - 2 * margin, h - 2 * margin)
    bg_model = np.zeros((1, 65), dtype=np.float64)
    fg_model = np.zeros((1, 65), dtype=np.float64)
    cv2.grabCut(bgr, mask, rect, bg_model, fg_model, 6, cv2.GC_INIT_WITH_MASK)

    foreground = np.isin(mask, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)
    count, labels, stats, _ = cv2.connectedComponentsWithStats(foreground, 8)
    if count <= 1:
        raise ValueError("Automatic cutout did not find a garment silhouette")
    largest = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    foreground = (labels == largest).astype(np.uint8)
    if foreground.sum() < h * w * .08:
        raise ValueError("Detected foreground is too small to be a garment")

    # Close tiny mask nicks, then fill enclosed holes so decorative loops show
    # the shirt fabric behind them instead of transparent background.
    foreground = cv2.morphologyEx(
        foreground, cv2.MORPH_CLOSE,
        cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    contours, _ = cv2.findContours(foreground, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    solid = np.zeros_like(foreground)
    cv2.drawContours(solid, contours, -1, 1, thickness=cv2.FILLED)
    alpha = cv2.GaussianBlur(solid * 255, (3, 3), .65)
    alpha = np.minimum(alpha, source_alpha)
    return np.dstack((bgr, alpha))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    result = garment_cutout(args.input)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    if not cv2.imwrite(str(args.output), result):
        raise IOError(f"Could not write image: {args.output}")
    print(f"Prepared transparent garment cutout: {args.output}")


if __name__ == "__main__":
    main()
