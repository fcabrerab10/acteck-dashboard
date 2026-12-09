"""Pinta una zona completa con FLUX.2 (mflux, local y gratis) en cuadros con traslape, y la deja con la paleta Mini World.
Se puede cortar y retomar: los cuadros ya pintados se guardan en <salida>_cuadros/ y no se repiten.

Uso:
  ~/acteck/ia/venv/bin/python scripts/ciudad/pintado/pintar_flux.py entrada.png salida.png [--escala 2] [--recorte x,y,w,h] [--prompt a]
  ~/acteck/ia/venv/bin/python scripts/ciudad/pintado/pintar_flux.py --solo-color pintado.png salida.png
"""
import argparse, os, subprocess, time
import numpy as np
from PIL import Image, ImageFilter

MFLUX = os.path.expanduser('~/acteck/ia/venv/bin/mflux-generate-flux2-edit')
BASE = ('Change only the rendering style, do not move, add or remove anything: every building, roof, street, tree, car, court and field '
        'stays exactly where it is with the same shape. Natural vivid colors with good contrast: light grey and white metal roofs with ribs, '
        'rusty orange-brown metal roofs where they are rusty, dark grey asphalt with white and yellow lines, rich green grass, brown dirt, '
        'deep green round trees with lighter sunlit tops, cream and white walls with small windows. Clear afternoon sunlight, crisp shadows, '
        'sharp clean edges, many tiny details. No haze, no fog, no text, no watermark, no logo.')
PROMPTS = {
    'a': 'Turn this aerial photo into a detailed isometric illustration for a city-building video game map. ' + BASE,
    'b': 'Turn this aerial photo into detailed isometric pixel art for a city-building video game map, small crisp pixels. ' + BASE,
    'd': 'Turn this aerial photo into a stylized hand-painted isometric illustration for a city-building video game map: not photorealistic, '
         'clean simplified surfaces, soft cel shading, crisp dark outlines, like a cozy pixel-perfect game. ' + BASE,
    'e': 'Turn this aerial photo into a stylized hand-painted isometric illustration for a city-building video game map: not photorealistic, '
         'clean simplified surfaces, soft cel shading, crisp dark outlines, like a cozy pixel-perfect game. Keep every roof in its ORIGINAL color: '
         'most metal roofs are light grey or white with ribs, only the ones that are really brown stay brown. ' + BASE.replace('rusty orange-brown metal roofs where they are rusty, ', ''),
    # interiores (2026-12-08, Fernando: «la oficina y la bodega con el estilo de Mini World… me gusta cómo se ven»)
    'o': ('Restyle this image as a stylized hand-painted isometric illustration for a cozy city-building video game, like a detailed miniature world: '
          'soft painterly shading, warm light, crisp thin dark outlines, rich small details. This is an office seen from above with the roof removed, '
          'with streets, parking and trees outside. Change ONLY the rendering style: keep every desk, chair, shelf, board, wall, carpet area, car, tree and '
          'its color exactly where it is, same size, same count. Do not add rooms, walls, furniture or people. No text.'),
    'w': ('Restyle this image as a stylized hand-painted isometric illustration for a cozy city-building video game, like a detailed miniature world: '
          'soft painterly shading, warm light, crisp thin dark outlines, rich small details. This is a distribution warehouse seen from above with the roof '
          'removed, with trucks, parking, a street and trees outside. Change ONLY the rendering style: keep every rack, pallet, box, forklift, truck, car, '
          'wall, floor marking, tree and its color exactly where it is, same size, same count. Do not add rooms, walls, vehicles or people. No text.'),
    # sprites (2026-12-08, Fernando: «hazlos más estilo Mini World»): vehículos y gente sobre fondo gris liso
    's': 'Repaint these small 3D vehicles and people as a stylized hand-painted isometric illustration for a cozy city-building video game map: '
         'not photorealistic, soft painterly cel shading, crisp thin dark outlines, small details like windows, windshields, headlights, wheels, '
         'roof lines, faces and clothes folds. Muted natural colors. Keep every vehicle and every person exactly where it is, same size, same '
         'direction and same colors; do not add, remove, merge or move anything. Keep the plain flat grey ground empty and uniform. No text, no watermark.',
    'c': 'Turn this 3D render into a detailed isometric illustration for a city-building video game map. ' + BASE,
}

def a_hsv(rgb):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]; mx = rgb.max(-1); mn = rgb.min(-1); d = mx - mn + 1e-6
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6
    return h, np.where(mx > 0, (mx - mn) / (mx + 1e-6), 0), mx

def de_hsv(h, s, v):
    i = np.floor(h * 6) % 6; f = h * 6 - np.floor(h * 6); p = v * (1 - s); q = v * (1 - f * s); t = v * (1 - (1 - f) * s)
    c = [(v, t, p), (q, v, p), (p, v, t), (p, q, v), (t, p, v), (v, p, q)]
    out = np.zeros(h.shape + (3,), np.float32)
    for k in range(6):
        m = i == k
        for j in range(3): out[..., j][m] = c[k][j][m]
    return out

def color_mw(img):
    """Paleta cálida y algo apagada como Mini World: verdes oliva, naranjas contenidos, asfalto gris cálido, luz dorada."""
    x = np.asarray(img.convert('RGB'), np.float32) / 255
    # balance de blancos: lo casi gris (calles, lámina, banquetas) debe quedar gris apenas cálido, no amarillo
    h, s, v = a_hsv(x); neutro = (s < .3) & (v > .3) & (v < .9)
    if neutro.mean() > .02:
        m = x[neutro].mean(0); obj = np.array([1.03, 1.0, .94]) * m.mean(); x = np.clip(x * (obj / m) ** .85, 0, 1)
    h, s, v = a_hsv(x); deg = h * 360
    naranja = np.clip(1 - np.abs(deg - 30) / 22, 0, 1)                  # techos que salen demasiado naranjas
    s = s * (1 - .3 * naranja)
    verde = np.clip(1 - np.abs(deg - 105) / 45, 0, 1)                   # pasto y árboles → oliva
    h = (h - verde * (14 / 360)) % 1; s = s * (1 - .12 * verde)
    azul = np.clip(1 - np.abs(deg - 215) / 40, 0, 1); s = s * (1 - .35 * azul)
    s = s * 1.05
    x = de_hsv(h, np.clip(s, 0, 1), v)
    gris = np.clip(1 - s / .18, 0, 1)[..., None]                        # grises (asfalto, lámina) un poco cálidos
    x = x * (1 - gris * .06) + gris * .06 * np.array([.62, .56, .5])
    x = x * np.array([1.03, 1.0, .94]); x = np.clip((x - .5) * 1.12 + .48, 0, 1) ** 1.05
    return Image.fromarray((x * 255).astype(np.uint8))

def ventana(n, sol):
    v = np.ones(n, np.float32); r = np.linspace(0, 1, sol, dtype=np.float32); v[:sol] = r; v[-sol:] = r[::-1]
    return np.outer(v, v)[..., None] + 1e-4

def main():
    a = argparse.ArgumentParser(); a.add_argument('entrada'); a.add_argument('salida')
    a.add_argument('--escala', type=float, default=1); a.add_argument('--recorte'); a.add_argument('--tam', type=int, default=1024); a.add_argument('--solape', type=int, default=192)
    a.add_argument('--prompt', default='a'); a.add_argument('--semilla', type=int, default=7); a.add_argument('--pasos', type=int, default=4); a.add_argument('--solo-color', action='store_true')
    a.add_argument('--fondo', help='r,g,b del fondo liso del render: lo vacío no se pinta y al final vuelve a ser fondo (interiores)')
    o = a.parse_args()
    if o.solo_color: color_mw(Image.open(o.entrada)).save(o.salida); return
    src = Image.open(o.entrada).convert('RGB')
    if o.recorte: x, y, w, h = map(int, o.recorte.split(',')); src = src.crop((x, y, x + w, y + h))
    if o.escala != 1: src = src.resize((round(src.width * o.escala), round(src.height * o.escala)), Image.LANCZOS)
    W, H, T, S = src.width, src.height, o.tam, o.solape; paso = T - S
    xs = list(range(0, max(1, W - T) + 1, paso)); ys = list(range(0, max(1, H - T) + 1, paso))
    if xs[-1] + T < W: xs.append(W - T)
    if ys[-1] + T < H: ys.append(H - T)
    mascara = None
    if o.fondo:  # 2026-12-08: en un cuadro casi vacío FLUX inventaba un cuarto entero; lo que es fondo se queda como fondo
        fc = np.array([float(v) for v in o.fondo.split(',')], np.float32)
        m = (np.abs(np.asarray(src, np.float32) - fc).max(-1) > 14).astype(np.uint8) * 255
        mascara = np.asarray(Image.fromarray(m).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(4)), np.float32)[..., None] / 255
    carpeta = os.path.splitext(o.salida)[0] + '_cuadros'; os.makedirs(carpeta, exist_ok=True)
    fs = os.path.join(carpeta, 'semilla.txt')  # para repintar cuadros con otra semilla (p. ej. los que salieron con neblina)
    if os.path.exists(fs): o.semilla = int(open(fs).read().strip() or o.semilla)
    total, t0 = len(xs) * len(ys), time.time(); print(f'{W}x{H}, {total} cuadros', flush=True)
    env = dict(os.environ, HF_HOME=os.path.expanduser('~/acteck/ia/hf'))
    for j, y in enumerate(ys):
        for i, x in enumerate(xs):
            fin = os.path.join(carpeta, f'{j}_{i}.png')
            if os.path.exists(fin): continue
            ent = os.path.join(carpeta, f'{j}_{i}_ent.png'); src.crop((x, y, x + T, y + T)).save(ent); t = time.time()
            if mascara is not None and mascara[y:y + T, x:x + T].mean() < .04:
                src.crop((x, y, x + T, y + T)).save(fin); print(f'cuadro {j},{i} ({j * len(xs) + i + 1}/{total}) vacío, sin pintar', flush=True); continue
            r = subprocess.run([MFLUX, '--quantize', '4', '--low-ram', '--small-text-encoder', '--steps', str(o.pasos), '--seed', str(o.semilla),
                                '--image-paths', ent, '--width', str(T), '--height', str(T), '--output', fin, '--prompt', PROMPTS[o.prompt]],
                               env=env, capture_output=True, text=True)
            print(f'cuadro {j},{i} ({j * len(xs) + i + 1}/{total}) {"ok" if r.returncode == 0 else "ERROR " + r.stderr[-300:]} en {time.time() - t:.0f}s', flush=True)
    acum = np.zeros((H, W, 3), np.float32); peso = np.zeros((H, W, 1), np.float32); vent = ventana(T, S)
    for j, y in enumerate(ys):
        for i, x in enumerate(xs):
            f = os.path.join(carpeta, f'{j}_{i}.png')
            if not os.path.exists(f): continue
            acum[y:y + T, x:x + T] += np.asarray(Image.open(f).convert('RGB').resize((T, T)), np.float32) * vent; peso[y:y + T, x:x + T] += vent
    pint = acum / np.maximum(peso, 1e-4)
    if mascara is not None: pint = pint * mascara + np.asarray(src, np.float32) * (1 - mascara)
    out = Image.fromarray(np.clip(pint, 0, 255).astype(np.uint8))
    color_mw(out).save(o.salida); print(f'listo en {(time.time() - t0) / 60:.0f} min -> {o.salida}', flush=True)

if __name__ == '__main__':
    main()
