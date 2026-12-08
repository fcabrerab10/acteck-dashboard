"""Pinta una captura del 3D como ilustración tipo maqueta pixelada (v3, 2026-12-07), sin IA.
Pasos: 1) bajar a la mitad (2 px por metro: el pixel se nota al verlo en grande, «tierno»), 2) aplanar con Kuwahara
(pinceladas: zonas planas que conservan orillas), 3) recolorear por tipo de terreno con una paleta de juego
(árboles verde vivo con luz, pasto, tierra arena, techos crema, asfalto gris parejo), 4) reducir a pocos colores sin
tramado (superficies planas), 5) contorno fino café oscuro en orillas fuertes.
uso: python3 pintar.py entrada.png salida.png [--sin-reducir]"""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import uniform_filter, sobel, gaussian_filter, distance_transform_edt, maximum_filter, binary_opening, binary_closing
from PIL import ImageDraw

def kuwahara(img, r):
    k = r + 1
    lum = img.mean(axis=2)
    m = np.stack([uniform_filter(img[..., c], k) for c in range(3)], axis=-1)
    var = uniform_filter(lum * lum, k) - uniform_filter(lum, k) ** 2
    off = r // 2 + (r % 2)
    best = np.full(lum.shape, np.inf); out = np.zeros_like(img)
    for dy, dx in [(-off, -off), (-off, off), (off, -off), (off, off)]:
        v = np.roll(var, (dy, dx), axis=(0, 1)); mm = np.roll(m, (dy, dx), axis=(0, 1))
        sel = v < best; best = np.where(sel, v, best); out[sel] = mm[sel]
    return out

def rgb_a_hsv(p):
    r, g, b = p[..., 0], p[..., 1], p[..., 2]
    mx, mn = p.max(-1), p.min(-1); d = mx - mn + 1e-6
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6
    return h, np.where(mx > 0, d / (mx + 1e-6), 0), mx

def hsv_a_rgb(h, s, v):
    i = np.floor(h * 6).astype(int) % 6; f = h * 6 - np.floor(h * 6)
    p, q, t = v * (1 - s), v * (1 - f * s), v * (1 - (1 - f) * s)
    sel = [i == k for k in range(6)]
    r = np.select(sel, [v, q, p, p, t, v]); g = np.select(sel, [t, v, v, q, p, p]); b = np.select(sel, [p, p, t, v, v, q])
    return np.stack([r, g, b], -1)

def rampa(t, colores):
    """t ∈ [0,1] → color interpolado en la rampa de hex."""
    c = np.array([[int(x[i:i + 2], 16) / 255 for i in (1, 3, 5)] for x in colores], dtype=np.float32)
    t = np.clip(t, 0, 1) * (len(c) - 1); i = np.clip(np.floor(t).astype(int), 0, len(c) - 2); f = (t - i)[..., None]
    return c[i] * (1 - f) + c[i + 1] * f

def suave(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def pintar(src, dst, reducir=True):
    """v4: base v2 (Kuwahara suave) + recoloreo CONTINUO por pesos (sin cortes) + 2 px/m para el pixel tierno."""
    im = Image.open(src).convert('RGB')
    if reducir: im = im.resize((im.width // 2, im.height // 2), Image.LANCZOS)
    o = np.asarray(im).astype(np.float32) / 255.0
    p = kuwahara(o, 2); p = kuwahara(p, 1)
    p = p * 0.88 + o * 0.12
    r, g, b = p[..., 0], p[..., 1], p[..., 2]
    lum = p.mean(axis=2)
    h, s, v = rgb_a_hsv(p)
    # Pesos suaves por terreno
    # Verde: g por encima de b y casi a la par o arriba de r; en lo oscuro (sombra de copas) basta muy poca saturación
    verde = suave(g - b, -0.005, 0.045) * suave(g - r, -0.03, 0.02) * np.maximum(suave(s, 0.07, 0.18), (1 - suave(lum, 0.18, 0.34)) * suave(g - b, 0.0, 0.03))
    oscuro = 1 - suave(lum, 0.28, 0.48)                                                 # copas (oscuras) vs pasto
    tierra = suave(r - b, 0.06, 0.16) * (1 - verde) * suave(lum, 0.3, 0.45)           # tierra/terracería
    gris = (1 - suave(s, 0.06, 0.16)) * (1 - verde) * suave(np.abs(g - b) + np.abs(r - g), 0.0, 0.03) ** 0 # asfalto y techos
    w3 = lambda x: x[..., None]
    t_lum = np.clip((lum - 0.12) / 0.6, 0, 1)
    copa = rampa(0.25 + 0.75 * t_lum, ['#2b5e29', '#3e8a32', '#5daa3c', '#8bcb52'])   # sombra = verde oscuro, nunca negro
    pasto = rampa(t_lum, ['#6c9a3c', '#8db54a', '#a9ca5c', '#c6dc7c'])
    veg = copa * w3(oscuro) + pasto * w3(1 - oscuro)
    tie = rampa(np.clip((lum - 0.3) / 0.55, 0, 1), ['#b48659', '#cc9f70', '#deb986', '#ecd3a5'])
    gri = rampa(np.clip((lum - 0.18) / 0.75, 0, 1), ['#43464d', '#5a5e66', '#8d8c88', '#d9d2c4', '#f7f1e4'])
    out = p * w3(1 - verde * 0.9) + veg * w3(verde * 0.9)
    out = out * w3(1 - tierra * 0.6) + tie * w3(tierra * 0.6)
    out = out * w3(1 - gris * 0.45) + gri * w3(gris * 0.45)
    # Lo demás (techos de color, canchas, contenedores): un poco más vivo
    l2 = out.mean(axis=2, keepdims=True); out = l2 + (out - l2) * 1.18
    out = (out - 0.5) * 1.04 + 0.53
    out = out * np.array([1.03, 1.0, 0.95], dtype=np.float32)
    # Contorno fino y suave en orillas fuertes
    gg = gaussian_filter(lum, 0.7)
    borde = np.clip((np.hypot(sobel(gg, 0), sobel(gg, 1)) - 0.25) / 0.3, 0, 1)[..., None]
    out = out * (1 - borde * 0.25) + np.array([0.29, 0.23, 0.19], dtype=np.float32) * borde * 0.25
    img = Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8))
    img, n = arboles(img, o)
    print(f'árboles dibujados: {n}')
    img.save(dst)

def arboles(img, o):
    """Redibuja las copas como arbolitos pixel (estilo Mini World) encima de la imagen pintada `img` (PIL, 2 px/m).
    `o` = captura original a la misma escala (float 0-1) para detectar las copas."""
    r, g, b = o[..., 0], o[..., 1], o[..., 2]
    lum = o.mean(axis=2)
    mx, mn = o.max(-1), o.min(-1); s = (mx - mn) / (mx + 1e-6)
    # verde normal, o verde con bruma azulada (manglares junto al mar): mucho más verde que rojo aunque haya azul
    copa = (((g - b > 0.0) & (g - r > -0.035)) | ((g - r > 0.06) & (g - b > -0.09))) & (lum < 0.48) & ((s > 0.12) | (lum < 0.3))
    copa = binary_closing(binary_opening(copa, iterations=1), iterations=2)
    dist = distance_transform_edt(copa)
    picos = (dist == maximum_filter(dist, size=7)) & (dist >= 3.2)
    ys, xs = np.nonzero(picos)
    rad = np.clip(dist[ys, xs] * 1.15, 3, 11)
    # Bosque continuo (manglar, arboledas): relleno en rejilla irregular dentro de la mancha
    rng = np.random.default_rng(7)
    gy, gx = np.mgrid[4:copa.shape[0] - 4:7, 4:copa.shape[1] - 4:7]
    gy = (gy + rng.integers(-3, 4, gy.shape)).ravel(); gx = (gx + rng.integers(-3, 4, gx.shape)).ravel()
    dentro = dist[gy, gx] >= 5
    ys = np.concatenate([ys, gy[dentro]]); xs = np.concatenate([xs, gx[dentro]])
    rad = np.concatenate([rad, rng.uniform(4.5, 6.5, dentro.sum())])
    orden = np.argsort(ys)          # de atrás hacia adelante
    # Piso del bosque: verde oscuro (no el gris de la foto) dentro de las manchas de copa
    a = np.asarray(img).copy(); interior = dist >= 1.5
    a[interior] = (a[interior] * 0.35 + np.array([38, 88, 36]) * 0.65).astype(np.uint8)
    img = Image.fromarray(a)
    d = ImageDraw.Draw(img, 'RGBA')
    puestos = []
    for k in orden:
        x, y, rr = int(xs[k]), int(ys[k]), float(rad[k])
        if any((x - px) ** 2 + (y - py) ** 2 < (0.8 * (rr + pr)) ** 2 for px, py, pr in puestos[-400:]): continue
        puestos.append((x, y, rr))
        # sombra en el piso (abajo a la derecha, como el sol de la mañana)
        d.ellipse([x - rr * 0.6, y - rr * 0.1, x + rr * 1.5, y + rr * 1.1], fill=(46, 54, 30, 90))
        d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(56, 130, 48, 255))                       # copa
        d.ellipse([x - rr * 0.35, y - rr * 0.2, x + rr, y + rr], fill=(40, 98, 40, 255))          # sombra de la copa
        d.ellipse([x - rr * 0.85, y - rr * 0.85, x + rr * 0.35, y + rr * 0.3], fill=(88, 168, 62, 255))   # luz
        d.ellipse([x - rr * 0.6, y - rr * 0.65, x - rr * 0.05, y - rr * 0.15], fill=(140, 204, 92, 255))  # brillo
    return img, len(puestos)

if __name__ == '__main__':
    pintar(sys.argv[1], sys.argv[2], reducir='--sin-reducir' not in sys.argv)
