"""Read local references only. Never request or resolve affiliate URLs."""
from pathlib import Path
import json
import zipfile
import xml.etree.ElementTree as ET
from PIL import Image, ImageOps, ImageDraw
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'character-concepts/temu-tops/references'
OUT.mkdir(parents=True, exist_ok=True)
NS = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
      'r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
      'a': 'http://schemas.openxmlformats.org/drawingml/2006/main'}
with zipfile.ZipFile(Path.home() / 'Downloads/Links and images.docx') as archive:
    relations = ET.fromstring(archive.read('word/_rels/document.xml.rels'))
    rels = {r.attrib['Id']: r.attrib for r in relations}
    document = ET.fromstring(archive.read('word/document.xml'))
    entries = []
    for paragraph in document.findall('.//w:p', NS):
        text = ''.join(t.text or '' for t in paragraph.findall('.//w:t', NS))
        links = [rels[h.attrib['{' + NS['r'] + '}id']]['Target'] for h in paragraph.findall('.//w:hyperlink', NS) if '{' + NS['r'] + '}id' in h.attrib]
        images = []
        for blip in paragraph.findall('.//a:blip', NS):
            target = rels[blip.attrib['{' + NS['r'] + '}embed']]['Target']
            filename = Path(target).name
            (OUT / filename).write_bytes(archive.read('word/' + target))
            images.append(filename)
        if text or links or images:
            entries.append({'text': text, 'links': links, 'images': images})
    (OUT / 'document-order.json').write_text(json.dumps(entries, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps(entries, ensure_ascii=False, indent=2))
reader = PdfReader(Path.home() / 'Downloads/Product ids.pdf')
(OUT / 'product-ids.txt').write_text('\n'.join(p.extract_text() for p in reader.pages), encoding='utf-8')
paths = [OUT / f for e in entries for f in e['images']]
sheet = Image.new('RGB', (1200, ((len(paths) + 3) // 4) * 370), 'white')
draw = ImageDraw.Draw(sheet)
for i, file in enumerate(paths):
    image = Image.open(file).convert('RGB')
    image = ImageOps.contain(image, (290, 335))
    x, y = (i % 4) * 300, (i // 4) * 370
    sheet.paste(image, (x + (300-image.width)//2, y+25))
    draw.text((x+8, y+5), f'{i+1}: {file.name}', fill='black')
sheet.save(OUT / 'contact-sheet.jpg')
