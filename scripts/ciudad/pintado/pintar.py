"""Pinta una captura del 3D como ilustración, sin IA:
1) Kuwahara (pinceladas de óleo: aplana zonas y conserva bordes) en dos pasadas,
2) paleta cálida y saturada tipo maqueta, 3) sombras/luces suaves,
4) contornos finos y oscuros donde hay bordes fuertes (techos, calles), 5) nitidez final.
uso: python3 pintar.py entrada.png salida.png"""
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import uniform_filter, sobel, gaussian_filter

def kuwahara(img, r):
    """Kuwahara clásico vectorizado: para cada pixel elige la media del cuadrante (de 4) con menor varianza."""
    k = r + 1
    lum = img.mean(axis=2)
    m = np.stack([uniform_filter(img[..., c], k) for c in range(3)], axis=-1)
    m2 = uniform_filter(lum * lum, k)
    ml = uniform_filter(lum, k)
    var = m2 - ml * ml
    H, W = lum.shape
    off = r // 2 + (r % 2)
    shifts = [(-off, -off), (-off, off), (off, -off), (off, off)]
    best = np.full((H, W), np.inf); out = np.zeros_like(img)
    for dy, dx in shifts:
        v = np.roll(var, (dy, dx), axis=(0, 1)); mm = np.roll(m, (dy, dx), axis=(0, 1))
        sel = v < best
        best = np.where(sel, v, best); out[sel] = mm[sel]
    return out

def pintar(src, dst):
    o = np.asarray(Image.open(src).convert('RGB')).astype(np.float32) / 255.0
    p = kuwahara(o, 4); p = kuwahara(p, 2)
    p = p * 0.85 + o * 0.15   # conserva detalle fino (rayas, coches)
    # Paleta: más saturación, contraste suave, sombras cálidas y luces cremosas
    l = p.mean(axis=2, keepdims=True)
    p = l + (p - l) * 1.35
    p = (p - 0.5) * 1.02 + 0.56   # sombras levantadas, luz de mañana
    calido = np.array([1.06, 1.0, 0.88], dtype=np.float32)
    p = p * calido
    sombra = np.clip(0.45 - l, 0, 1) * np.array([0.10, 0.04, -0.02], dtype=np.float32)
    p = p + sombra
    # Contornos: bordes fuertes de la luminancia original suavizada
    g = gaussian_filter(o.mean(axis=2), 1.0)
    borde = np.hypot(sobel(g, 0), sobel(g, 1))
    borde = np.clip((borde - 0.30) / 0.30, 0, 1)[..., None]
    p = p * (1 - borde * 0.30) + np.array([0.25, 0.19, 0.15], dtype=np.float32) * borde * 0.30
    img = Image.fromarray((np.clip(p, 0, 1) * 255).astype(np.uint8))
    img = img.filter(ImageFilter.UnsharpMask(radius=1.2, percent=110, threshold=1))
    img.save(dst)

if __name__ == '__main__':
    pintar(sys.argv[1], sys.argv[2])
