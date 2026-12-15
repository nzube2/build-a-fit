"""Check incremental exports without touching the wardrobe's real artwork."""
import ast
import os
from pathlib import Path
import tempfile
import unittest

class ColourExportTests(unittest.TestCase):
    def test_palette_change_regenerates_existing_texture(self):
        script = Path(__file__).resolve().parents[1] / 'scripts/export-avatar-colours.py'
        tree = ast.parse(script.read_text(encoding='utf-8'))
        functions = ast.Module(
            body=[node for node in tree.body if isinstance(node, ast.FunctionDef)],
            type_ignores=[],
        )
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / 'src').mkdir()
            palette_file = root / 'src/hair.js'
            palette_file.write_text('palette')
            exporter = root / 'export.py'
            exporter.write_text('exporter')
            source, output = root / 'input.png', root / 'output.png'
            source.write_bytes(b'source fixture')
            output.write_bytes(b'existing texture fixture')
            for file in (source, exporter, palette_file):
                os.utime(file, (100, 100))
            os.utime(output, (200, 200))
            # Stop at image decoding: this regression checks invalidation,
            # without requiring Pillow/NumPy or rebuilding actual artwork.
            class RegenerationStarted(Exception):
                pass

            class ImageProbe:
                @staticmethod
                def open(file):
                    self.assertEqual(file, source)
                    raise RegenerationStarted()

            namespace = {'ROOT': root, '__file__': str(exporter), 'Path': Path, 'Image': ImageProbe}
            exec(compile(functions, str(script), 'exec'), namespace)
            namespace['export']((source, output, '#ff0000', False))
            self.assertEqual(output.read_bytes(), b'existing texture fixture')
            os.utime(palette_file, (300, 300))
            with self.assertRaises(RegenerationStarted):
                namespace['export']((source, output, '#ff0000', False))


if __name__ == '__main__':
    unittest.main()
