"""Placement adjustments for studio finds on the avatar canvas."""
import cv2
import numpy as np
from scipy.ndimage import gaussian_filter1d


def adjust(garment, body, number):
    if number == 32:
        result = garment.copy()
        # The back rim occupies the rows above the two standing front points.
        fade = np.clip((np.arange(result.shape[0])-236)/6, 0, 1)
        result[:, :, 3] = np.rint(result[:, :, 3]*fade[:, None]).astype(np.uint8)
        return raise_vest_shoulders(result, body)
    if number not in (33, 34):
        return garment
    y, x = np.indices(garment.shape[:2], dtype=np.float32)
    alpha = garment[:, :, 3]
    if number == 33:
        # Keep the neckline and bust fixed and extend the lower panel to the waist.
        rows = np.flatnonzero((alpha[:, 395:629] > 170).sum(axis=1) > 12)
        hem = rows[-1]
        new_hem = max(hem, 620)
        sample_y = np.where(y > 375, 375 + (y-375)*(hem-375)/(new_hem-375), y)
    else:
        # Follow the shoulder slope while leaving the central neck opening alone.
        cloth = alpha > 130
        skin = body[:, :, 3] > 130
        cap = cloth.argmax(axis=0)
        shoulder = skin.argmax(axis=0)
        lateral = np.abs(np.arange(alpha.shape[1]) - alpha.shape[1]/2)
        weight = np.clip((lateral-52)/21, 0, 1)*np.clip((183-lateral)/25, 0, 1)
        active = cloth.any(axis=0) & skin.any(axis=0) & (cap < 355) & (shoulder < 355)
        delta = gaussian_filter1d(np.where(active, np.clip(shoulder-3-cap, -18, 12)*weight, 0), 3)
        sample_y = y-delta*np.exp(-((y-cap)/65)**2)
    pixels = garment.astype(np.float32)/255
    pixels[:, :, :3] *= pixels[:, :, 3:4]
    fitted = cv2.remap(pixels, x, sample_y.astype(np.float32), cv2.INTER_LINEAR)
    fitted[:, :, :3] /= np.maximum(fitted[:, :, 3:4], 1e-6)
    result = np.uint8(np.clip(fitted*255+.5, 0, 255))
    return extend_handkerchief_hem(result) if number == 33 else result


def extend_handkerchief_hem(garment):
    """Lengthen the draped panels together to keep the reference's pointed shape."""
    y, x = np.indices(garment.shape[:2], dtype=np.float32)
    sample_y = np.where(y > 415, 415 + (y-415)/1.27, y).astype(np.float32)
    pixels = garment.astype(np.float32)/255
    pixels[:, :, :3] *= pixels[:, :, 3:4]
    fitted = cv2.remap(pixels, x, sample_y, cv2.INTER_LINEAR)
    fitted[:, :, :3] /= np.maximum(fitted[:, :, 3:4], 1e-6)
    return np.uint8(np.clip(fitted*255+.5, 0, 255))


def raise_vest_shoulders(garment, body):
    cloth = garment[:, :, 3] > 115
    skin = body[:, :, 3] > 135
    cap, shoulder = cloth.argmax(axis=0), skin.argmax(axis=0)
    y, x = np.indices(cloth.shape, dtype=np.float32)
    lateral = np.abs(x[0] - cloth.shape[1]/2)
    weight = np.clip((lateral-51)/22,0,1)*np.clip((190-lateral)/26,0,1)
    valid = cloth.any(axis=0) & skin.any(axis=0) & (cap < 365) & (shoulder < 365)
    lift = gaussian_filter1d(np.where(valid, weight*np.clip(cap-shoulder+4, 5, 19), 0), 2)
    sample_y = y + lift*np.exp(-((y-cap)/70)**2)
    pixels = garment.astype(np.float32)/255
    pixels[:, :, :3] *= pixels[:, :, 3:4]
    fitted = cv2.remap(pixels, x, sample_y.astype(np.float32), cv2.INTER_LINEAR)
    fitted[:, :, :3] /= np.maximum(fitted[:, :, 3:4], 1e-6)
    return np.uint8(np.clip(fitted*255+.5, 0, 255))
