"""Bake the existing SVG colour curves into reusable transparent textures."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import re
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
HAIR = ROOT / 'assets/avatar-hair'
definitions = (ROOT / 'src/hair.js').read_text(encoding='utf-8')
hair_colours = {name: re.findall(r'#[0-9a-fA-F]{6}', values)
                for name, values in re.findall(r'(\w+): \[([^\]]+)\]', definitions)}
lip_section = definitions.split('const lipColours = {', 1)[1].split('};', 1)[0]
lip_colours = {name.strip(" '\""): colour for name, colour in
               re.findall(r"([^,:{}]+):\s*'(#[0-9a-fA-F]{6})'", lip_section)}

def rgb(hex_colour):
    return np.array([int(hex_colour[i:i+2], 16) / 255 for i in (1, 3, 5)])

def export(task):
    source, destination, palette, hair = task
    if destination.exists() and destination.stat().st_mtime >= max(
        source.stat().st_mtime, Path(__file__).stat().st_mtime,
        (ROOT / 'src/hair.js').stat().st_mtime,
    ):
        return
    image = Image.open(source).convert('RGBA')
    data = np.asarray(image).copy()
    luma = np.dot(data[..., :3] / 255, [.2126, .7152, .0722])
    if hair:
        base, highlight, shadow = map(rgb, palette)
        table = np.array([shadow, base, highlight, highlight + (1-highlight)*.24])
        luma = np.power(luma, .55)
    else:
        c = rgb(palette)
        table = np.array([c*0, c*.55, c, c+(1-c)*.22, c+(1-c)*.48, c+(1-c)*.7, c*0+1])
    for channel in range(3):
        data[..., channel] = np.round(np.interp(luma, np.linspace(0, 1, len(table)), table[:, channel]) * 255).astype('uint8')
    data[data[..., 3] == 0, :3] = 0
    destination.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(data).save(destination, lossless=True, method=2)

tasks = []
for folder in (HAIR, HAIR / 'mobile'):
    for source in folder.glob('*.webp'):
        if not (re.search(r'-(front|back)(-(small|large))?$', source.stem) or source.stem == 'temple-hair'):
            continue
        for colour, palette in hair_colours.items():
            if colour != 'Natural':
                tasks.append((source, folder / 'colours' / colour / source.name, palette, True))
for colour, value in lip_colours.items():
    tasks.append((HAIR / 'lips-original.webp', HAIR / 'colours' / colour.replace(' ', '-') / 'lips-original.webp', value, False))
with ThreadPoolExecutor(max_workers=4) as executor:
    list(executor.map(export, tasks))
print(f'Prepared {len(tasks)} colour textures')
