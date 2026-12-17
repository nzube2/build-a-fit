"""Small geometry regressions for the offline fitter."""
from pathlib import Path
import runpy
import unittest

fitter = runpy.run_path(str(Path(__file__).resolve().parents[1] / 'scripts/garment-fit.py'))


class GarmentFitTests(unittest.TestCase):
    def test_mask_spans_preserve_openings(self):
        self.assertEqual(fitter['runs']([0, 255, 255, 0, 0, 255, 0], 128), [(1, 2), (5, 5)])

    def test_fit_rejects_excessive_stretch(self):
        self.assertIsNone(fitter['mesh_point']((10, 30), (0, 100), 1, 100))
        self.assertEqual(fitter['mesh_point']((10, 30), (8, 32), 1, 4), (10, 30, 8, 32))

    def test_torso_landmarks_taper_bust_to_waist_and_hip(self):
        span = fitter['torso_span']
        bust = span(385, (300, 720), 'shirt')
        waist = span(505, (300, 720), 'shirt')
        hip = span(620, (300, 720), 'shirt')
        self.assertIsNotNone(bust)
        self.assertLess(waist[1] - waist[0], bust[1] - bust[0])
        self.assertGreater(hip[1] - hip[0], waist[1] - waist[0])

    def test_torso_landmarks_are_clipped_to_avatar_mask(self):
        self.assertEqual(fitter['torso_span'](385, (410, 614), 'shirt'), (410, 614))
        self.assertIsNone(fitter['torso_span'](280, (350, 674), 'shirt'))

    def test_rigid_accessory_keeps_pixels_and_alpha(self):
        pixels = bytes([200, 100, 40, 255, 20, 0, 0, 0] * 4)
        output, width, padding = fitter['fit_rgba'](pixels, 2, 4, bytes(1024*1536*4),
                                                   (420, 300, 100, 100), 'accessory', False)
        for row in range(4):
            start = (row*width+padding)*4
            self.assertEqual(output[start:start+8], pixels[row*8:(row+1)*8])
            self.assertEqual(output[start-1], 0)


if __name__ == '__main__':
    unittest.main()
