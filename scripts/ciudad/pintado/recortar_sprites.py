"""Recorta los sprites pintados (hoja_<n>_pintada.png) con su máscara del render y arma un atlas para la app.
Uso: python recortar_sprites.py dir_render dir_pintadas salida_dir
Salida: sprites.webp (atlas) + sprites.json { t: { rumbo: [x, y, w, h, ax, ay, m] } } con m = pixeles por metro del atlas
y (ax, ay) = punto del suelo bajo la pieza dentro del cuadro."""
import json, sys, numpy as np
from collections import deque
from PIL import Image, ImageFilter
ren, pin, sal = sys.argv[1:4]
V = {'grandes': 50.0, 'coches': 90 * .43, 'gente': 15.5}   # mismo v que hoja.html
DEST = float(__import__("os").environ.get("DEST", 10))   # pixeles por metro en el atlas (el mapa va a 4; deja acercar 2.5×)
frames, piezas = {}, []
for n, v in V.items():
    pxpm = 2048 / (2 * v)
    col = Image.open(f'{pin}/hoja_{n}_pintada.png').convert('RGB').resize((2048, 2048), Image.LANCZOS)
    m = Image.open(f'{ren}/hoja_{n}_mascara.png').convert('L').point(lambda x: 255 if x > 128 else 0)
    md = np.asarray(m.filter(ImageFilter.MaxFilter(5))) > 0           # 2 px de margen para el contorno pintado
    alfa = Image.fromarray((md * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(.8))
    usado = np.zeros_like(md)
    for L in json.load(open(f'{ren}/hoja_{n}_lugares.json')):
        px, py = L['px'], L['py']
        # semilla: el pixel de máscara más cercano
        ys, xs = np.nonzero(md[max(0, py - 40):py + 40, max(0, px - 40):px + 40])
        if not len(xs): print('sin máscara', n, L); continue
        k = np.argmin((xs + max(0, px - 40) - px) ** 2 + (ys + max(0, py - 40) - py) ** 2); sx, sy = xs[k] + max(0, px - 40), ys[k] + max(0, py - 40)
        if usado[sy, sx]: print('encimado', n, L); continue
        q = deque([(sy, sx)]); usado[sy, sx] = 1; x0 = x1 = sx; y0 = y1 = sy
        while q:
            y, x = q.popleft(); x0, x1, y0, y1 = min(x0, x), max(x1, x), min(y0, y), max(y1, y)
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                a, b = y + dy, x + dx
                if 0 <= a < 2048 and 0 <= b < 2048 and md[a, b] and not usado[a, b]: usado[a, b] = 1; q.append((a, b))
        caja = (x0, y0, x1 + 1, y1 + 1); im = col.crop(caja).convert('RGBA'); im.putalpha(alfa.crop(caja))
        f = DEST / pxpm; im = im.resize((max(1, round(im.width * f)), max(1, round(im.height * f))), Image.LANCZOS)
        ax, ay = (px - x0) * f, (py + .8 * .7071 * pxpm - y0) * f
        piezas.append((L['t'], L['rumbo'], im, ax, ay))
# atlas en renglones
W = 1024; x = y = h = 0; pos = []
for t, r, im, ax, ay in sorted(piezas, key=lambda p: -p[2].height):
    if x + im.width > W: x, y, h = 0, y + h + 2, 0
    pos.append((t, r, im, x, y, ax, ay)); x += im.width + 2; h = max(h, im.height)
atlas = Image.new('RGBA', (W, y + h))
for t, r, im, x, y, ax, ay in pos:
    atlas.paste(im, (x, y)); frames.setdefault(t, {})[r] = [x, y, im.width, im.height, round(ax, 1), round(ay, 1)]
atlas.save(f'{sal}/sprites.webp', lossless=False, quality=90)
json.dump({'m': DEST, 'f': frames}, open(f'{sal}/sprites.json', 'w'), separators=(',', ':'))
print(len(piezas), 'piezas', atlas.size)
