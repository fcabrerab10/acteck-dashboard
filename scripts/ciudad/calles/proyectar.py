"""Proyecta calles de OpenStreetMap (JSON de Overpass) a pixeles de una zona pintada (misma fórmula que
src/modules/ciudad/pintado/zonas.js#puntoEnZona) y dibuja una revisión encima del mapa pintado.
Uso: python proyectar.py osm.json zona(acteck|manzanillo) mapa.webp salida_revision.jpg"""
import json, math, sys
from PIL import Image, ImageDraw
ZONAS = {'acteck': dict(lat=20.73884, lon=-103.38790, r0=-2, c0=-2, ancho=4096, dx=-8, dy=76),
         'manzanillo': dict(lat=19.0706, lon=-104.2898, r0=-1, c0=-1, ancho=3072)}
PPM, AZ, EL, T = 4, math.radians(36), math.radians(45), 1024
def punto(z, lat, lon):
    a, e2 = 6378137, 6.69437999014e-3; la = math.radians(z['lat']); s = math.sin(la)
    Rn = a / math.sqrt(1 - e2 * s * s); Rm = Rn * (1 - e2) / (1 - e2 * s * s)
    E = math.radians(lon - z['lon']) * Rn * math.cos(la); N = math.radians(lat - z['lat']) * Rm
    u = E * math.cos(AZ) + N * math.sin(AZ); v = -E * math.sin(AZ) + N * math.cos(AZ)
    # La captura (captura.html) mira hacia el sur: la imagen sale girada 180° contra el marco E/N, por eso -u y +v.
    return (-u * PPM - z['c0'] * T + z.get('dx', 0), (v * math.sin(EL)) * PPM - z['r0'] * T + z.get('dy', 0))
if __name__ == '__main__':
    osm, zn, mapa, sal = sys.argv[1:5]; z = ZONAS[zn]
    im = Image.open(mapa).convert('RGB'); k = im.width / z['ancho']; d = ImageDraw.Draw(im)
    col = {'motorway': (255, 0, 255), 'trunk': (255, 0, 255), 'primary': (255, 0, 0), 'secondary': (255, 120, 0), 'tertiary': (255, 220, 0),
           'residential': (0, 200, 255), 'unclassified': (0, 200, 255), 'service': (0, 120, 255), 'living_street': (0, 200, 255)}
    for e in json.load(open(osm))['elements']:
        h = e['tags'].get('highway', ''); c = col.get(h.replace('_link', ''))
        if not c or 'geometry' not in e: continue
        pts = [tuple(v * k for v in punto(z, g['lat'], g['lon'])) for g in e['geometry']]
        d.line(pts, fill=c, width=2 if h in ('service', 'residential', 'living_street') else 3)
    im.save(sal, quality=88)
