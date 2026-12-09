"""Grafo de calles de una zona pintada a partir de OpenStreetMap (JSON de Overpass con `out geom`), en pixeles de la
imagen completa, para que carros, camiones y gente de la vista pintada sigan las calles reales.
Uso: python grafo.py osm.json zona salida.json [--servicio]
  --servicio: también las vías `service` como locales (clase 4); en Manzanillo son los carriles de la terminal.
Salida: { n: [[x, y], …] (pixeles enteros), v: [[clase, sentido, [i, j, …]], …] (vías de autos),
          p: [[clase, [i, …]], …] (andadores) }. clase: 0 autopista, 1 primaria, 2 secundaria, 3 terciaria, 4 local.
sentido: 1 = sólo en el sentido de los puntos, 0 = doble. Datos © OpenStreetMap (ODbL)."""
import json, sys
from proyectar import ZONAS, punto
osm, zn, sal = sys.argv[1:4]; z = ZONAS[zn]; W = z['ancho']; M = 150
CL = {'motorway': 0, 'trunk': 0, 'primary': 1, 'secondary': 2, 'tertiary': 3, 'unclassified': 4, 'residential': 4, 'living_street': 4}
if '--servicio' in sys.argv[4:]: CL['service'] = 4
PEA = {'footway', 'pedestrian', 'path'}
idx, n, v, p = {}, [], [], []
def nodo(i, g):
    if i not in idx:
        x, y = punto(z, g['lat'], g['lon']); idx[i] = len(n); n.append([round(x), round(y)])
    return idx[i]
dentro = lambda g: (lambda x, y: -M <= x <= W + M and -M <= y <= W + M)(*punto(z, g['lat'], g['lon']))
for e in json.load(open(osm))['elements']:
    t = e.get('tags', {}); h = t.get('highway', ''); base = h.replace('_link', '')
    if 'geometry' not in e or (base not in CL and h not in PEA) or t.get('area') == 'yes': continue
    # trozos consecutivos dentro del recuadro
    trozos, cur = [], []
    for g in e['geometry']:
        i = (round(g['lat'], 7), round(g['lon'], 7)) if g else None   # sin ids: el cruce es la misma coordenada
        if g and dentro(g): cur.append(nodo(i, g))
        elif cur: trozos.append(cur); cur = []
    if cur: trozos.append(cur)
    for tr in trozos:
        if len(tr) < 2: continue
        if base in CL:
            ow = t.get('oneway'); sen = 1 if ow in ('yes', 'true', '1') or (base == 'motorway' and ow != 'no') or t.get('junction') == 'roundabout' else 0
            if ow == '-1': tr = tr[::-1]; sen = 1
            v.append([CL[base], sen, tr])
        else: p.append([5, tr])
json.dump({'fuente': '© OpenStreetMap (ODbL)', 'n': n, 'v': v, 'p': p}, open(sal, 'w'), separators=(',', ':'))
print(len(n), 'nodos', len(v), 'vías', len(p), 'andadores')
