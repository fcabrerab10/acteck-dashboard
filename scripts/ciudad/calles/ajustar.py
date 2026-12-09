"""Corrimiento fino (dx, dy) en pixeles de la imagen completa entre las calles de OSM (proyectadas con proyectar.punto)
y el asfalto de la captura de Google (gris poco saturado). Uso: python ajustar.py osm.json zona mosaico.png"""
import json, math, sys, numpy as np
from PIL import Image, ImageFilter
from proyectar import ZONAS, punto
osm, zn, mapa = sys.argv[1:4]; z = ZONAS[zn]; W = z['ancho']; N = 2048; k = N / W
a = np.asarray(Image.open(mapa).convert('RGB').resize((N, N))).astype(int); mx, mn = a.max(2), a.min(2)
g = (((mx - mn) / np.maximum(mx, 1) < 0.12) & (mx > 40) & (mx < 130)).astype('uint8') * 255
gb = np.asarray(Image.fromarray(g).filter(ImageFilter.GaussianBlur(2))).astype(float) / 255
P = []
for e in json.load(open(osm))['elements']:
    if e['tags'].get('highway', '').replace('_link', '') in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified') and 'geometry' in e:
        q = [punto(z, p['lat'], p['lon']) for p in e['geometry']]
        for (x0, y0), (x1, y1) in zip(q, q[1:]):
            for t in np.linspace(0, 1, max(1, int(math.hypot(x1 - x0, y1 - y0) / 6)), endpoint=False): P.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t))
P = np.array(P)
def f(dx, dy):
    Q = (P + [dx, dy]) * k; ok = (Q[:, 0] >= 0) & (Q[:, 0] < N - 1) & (Q[:, 1] >= 0) & (Q[:, 1] < N - 1)
    return gb[Q[ok, 1].astype(int), Q[ok, 0].astype(int)].mean()
b = max((f(dx, dy), dx, dy) for dx in range(-200, 201, 8) for dy in range(-200, 201, 8))
b = max((f(dx, dy), dx, dy) for dx in range(b[1] - 8, b[1] + 9, 2) for dy in range(b[2] - 8, b[2] + 9, 2))
print('corrimiento', b[1], b[2], 'puntaje', round(b[0], 4), 'sin corrimiento', round(f(0, 0), 4))
