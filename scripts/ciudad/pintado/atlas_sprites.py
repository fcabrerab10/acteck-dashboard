"""Atlas de sprites para la vista pintada (4.28.56): junta los renders de kit3d/sprites.html
(.ciudad-proto/ia/render/spr_<t>_<rumbo>[_a|_b].png + spr_indice.json), los baja a DEST px por metro y les pone la
paleta del mapa (color_mw, calculada sobre el atlas con fondo gris como en la prueba que aprobó Fernando).
Uso: python atlas_sprites.py dir_render salida_dir
Salida: sprites.webp + sprites.json { m: px por metro, r: rumbos, f: { nombre: [x, y, w, h, ax, ay] } }."""
import json, sys
from PIL import Image
sys.path.insert(0, __import__('os').path.dirname(__file__))
from pintar_flux import color_mw
import os
ren, sal = sys.argv[1:3]; DEST = float(os.environ.get('DEST', 14)); PRE = os.environ.get('PRE', 'spr_'); NOMBRE = os.environ.get('NOMBRE', 'sprites')
I = json.load(open(f'{ren}/{PRE}indice.json')); k = DEST / I['pxm']
piezas = []
for n, (W, H, ax, ay) in I['sprites'].items():
    im = Image.open(f'{ren}/{PRE}{n}.png').convert('RGBA'); b = im.getbbox()
    if not b: continue
    im = im.crop(b); im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
    piezas.append((n, im, (ax - b[0]) * k, (ay - b[1]) * k))
AN = 2048; x = y = h = 0; pos = []
for n, im, ax, ay in sorted(piezas, key=lambda p: (-p[1].height, p[0])):
    if x + im.width > AN: x, y, h = 0, y + h + 2, 0
    pos.append((n, im, x, y, ax, ay)); x += im.width + 2; h = max(h, im.height)
alto = y + h
fondo = Image.new('RGB', (AN, alto), (138, 135, 127)); alfa = Image.new('L', (AN, alto), 0)
for n, im, x, y, ax, ay in pos: fondo.paste(im, (x, y), im); alfa.paste(im.getchannel('A'), (x, y))
atlas = color_mw(fondo).convert('RGBA'); atlas.putalpha(alfa)
atlas.save(f'{sal}/{NOMBRE}.webp', quality=90, method=6)
json.dump({'m': DEST, 'r': I['rumbos'], 'f': {n: [x, y, im.width, im.height, round(ax, 1), round(ay, 1)] for n, im, x, y, ax, ay in pos}},
          open(f'{sal}/{NOMBRE}.json', 'w'), separators=(',', ':'))
print(len(pos), 'sprites', atlas.size)
