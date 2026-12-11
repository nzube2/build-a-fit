"""Clean the edge of a transparent hair layer without changing its silhouette.

Usage:
    python scripts/clean_hair_edges.py hair_layer.png hair_cleaned.png

The defaults are intentionally gentle. Hair strands are thin, so the script
removes only small isolated components and softens the alpha transition rather
than applying a hard global threshold.
"""

from __future__ import annotations

import argparse
from pathlib import Path

import cv2
import numpy as np
from PIL import Image


# Adjust these values when a source cutout needs a different treatment.
blur_radius = 1.35
edge_erosion = 1
defringe_strength = 0.78


def _odd_kernel(radius: float) -> int:
    """Return a small odd kernel size suitable for an OpenCV operation."""
    size = max(1, int(round(radius * 2)) + 1)
    return size if size % 2 else size + 1


def _remove_tiny_artifacts(alpha: np.ndarray, erosion: int) -> np.ndarray:
    """Remove isolated specks and very narrow canvas-edge fringe components."""
    binary = (alpha > 10).astype(np.uint8)
    kernel_size = max(1, int(erosion) * 2 + 1)
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (kernel_size, kernel_size))
    opened = cv2.morphologyEx(binary, cv2.MORPH_OPEN, kernel)

    # Keep the original alpha for normal hair strands. Opening is used as a
    # component guide so thin, legitimate strands are not erased wholesale.
    count, labels, stats, _ = cv2.connectedComponentsWithStats(
        opened, connectivity=8
    )
    keep = np.zeros_like(binary)
    image_height, image_width = binary.shape
    for component in range(1, count):
        x, y, width, height, area = stats[component]
        touches_canvas_edge = x == 0 or y == 0 or x + width == image_width or y + height == image_height
        narrow_vertical_fringe = touches_canvas_edge and width <= max(3, erosion + 2) and height >= width * 8
        if area >= 10 and not narrow_vertical_fringe:
            keep[labels == component] = 1

    # Components that were not in the opened guide are retained unless they
    # are tiny. This preserves the fine points of waves and flyaways.
    original_count, original_labels, original_stats, _ = cv2.connectedComponentsWithStats(
        binary, connectivity=8
    )
    cleaned = np.zeros_like(alpha)
    for component in range(1, original_count):
        area = original_stats[component, cv2.CC_STAT_AREA]
        if area >= 10 or np.any(keep[original_labels == component]):
            cleaned[original_labels == component] = alpha[original_labels == component]
    return cleaned


def _smooth_alpha(alpha: np.ndarray, radius: float, erosion: int) -> np.ndarray:
    """Soften and gently contrast-stretch the alpha contour."""
    sigma = max(0.1, float(radius))
    softened = cv2.GaussianBlur(alpha.astype(np.float32), (0, 0), sigmaX=sigma)

    # Keep the transition soft while restoring a mostly opaque hair interior.
    low, high = 16.0, 238.0
    levels = np.clip((softened - low) * 255.0 / (high - low), 0.0, 255.0)
    levels = np.maximum(levels, alpha.astype(np.float32) * 0.96)

    # A light erosion reduces a one-pixel matte fringe without making a hard
    # straight edge. It only attenuates the boundary, never crops the layer.
    if erosion > 0:
        kernel_size = int(erosion) * 2 + 1
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (kernel_size, kernel_size))
        core = cv2.erode((alpha > 180).astype(np.uint8), kernel)
        boundary = (core == 0) & (levels > 0)
        levels[boundary] *= 0.90
    return np.uint8(np.clip(levels, 0, 255))


def _defringe(rgb: np.ndarray, alpha: np.ndarray, strength: float) -> np.ndarray:
    """Replace contaminated edge colour by an inpainted colour from the hair."""
    strength = float(np.clip(strength, 0.0, 1.0))
    # Include both semi-transparent pixels and a one-pixel ring around the
    # opaque silhouette. The latter catches dark/light matte pixels that still
    # have nearly-opaque alpha on the *outer* edge of the hair.
    soft_edge = (alpha > 0) & (alpha < 235)
    opaque = (alpha >= 235).astype(np.uint8)
    edge_kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    outer_ring = cv2.morphologyEx(opaque, cv2.MORPH_GRADIENT, edge_kernel).astype(bool)
    # Only repair the outer ring where pixels are not fully opaque. Fully
    # opaque boundary pixels are already valid hair colour; inpainting them
    # could sample transparent canvas colour and create a dark outline.
    outer_ring &= alpha < 250
    edge_mask = (soft_edge | outer_ring).astype(np.uint8) * 255
    if not np.any(edge_mask):
        return rgb

    # Inpainting estimates colour from nearby opaque hair pixels, removing the
    # black/white matte that was baked into semi-transparent source pixels.
    repaired = cv2.inpaint(rgb, edge_mask, 3.0, cv2.INPAINT_TELEA)
    blend = (edge_mask.astype(np.float32) / 255.0) * strength
    blend = blend[..., None]
    return np.uint8(np.clip(rgb.astype(np.float32) * (1.0 - blend) + repaired * blend, 0, 255))


def clean_hair_layer(
    input_path: str | Path = "hair_layer.png",
    output_path: str | Path = "hair_cleaned.png",
    blur_radius_value: float = blur_radius,
    edge_erosion_value: int = edge_erosion,
    defringe_strength_value: float = defringe_strength,
) -> None:
    """Clean one RGBA PNG and write a new RGBA PNG."""
    source = Image.open(input_path).convert("RGBA")
    rgba = np.asarray(source, dtype=np.uint8)
    rgb = rgba[..., :3]
    alpha = rgba[..., 3]

    filtered_alpha = _remove_tiny_artifacts(alpha, edge_erosion_value)
    clean_alpha = _smooth_alpha(filtered_alpha, blur_radius_value, edge_erosion_value)
    clean_rgb = _defringe(rgb, clean_alpha, defringe_strength_value)

    # Transparent pixels carry no useful colour and can otherwise reintroduce
    # a matte when a browser resamples the PNG.
    clean_rgb[clean_alpha == 0] = 0
    result = np.dstack((clean_rgb, clean_alpha))
    Image.fromarray(result, mode="RGBA").save(output_path, format="PNG", optimize=True)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", nargs="?", default="hair_layer.png")
    parser.add_argument("output", nargs="?", default="hair_cleaned.png")
    parser.add_argument("--blur-radius", type=float, default=blur_radius)
    parser.add_argument("--edge-erosion", type=int, default=edge_erosion)
    parser.add_argument("--defringe-strength", type=float, default=defringe_strength)
    args = parser.parse_args()
    clean_hair_layer(
        args.input,
        args.output,
        args.blur_radius,
        args.edge_erosion,
        args.defringe_strength,
    )
    print(f"Saved cleaned hair layer to {args.output}")


if __name__ == "__main__":
    main()
