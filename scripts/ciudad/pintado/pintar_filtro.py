#!/usr/bin/env python3
"""Pintado sin IA para interiores 3D (oficina, CEDIS): respeta la planta al 100 %.

FLUX inventa cuartos sobre los renders de interiores (noche 2026-12-08), así que el estilo
«pintado a mano» se hace con filtros: manchas planas (mean-shift), trazo de contorno café suave,
textura de pincel y papel, y una gradación cálida como la del mapa pintado.

  python pintar_filtro.py entrada.png salida.png [--fuerza 1] [--recorte x,y,w,h]
"""
import argparse
import cv2
import numpy as np


def ruido(h, w, escala, semilla):
    r = np.random.default_rng(semilla)
    n = r.standard_normal((h // escala + 2, w // escala + 2)).astype(np.float32)
    return cv2.resize(n, (w, h), interpolation=cv2.INTER_CUBIC)


def pinceladas(h, w, semilla):
    """Textura de pincel: ruido estirado en diagonal (las dos direcciones isométricas)."""
    r = np.random.default_rng(semilla)
    t = np.zeros((h, w), np.float32)
    for ang in (30, -30):
        n = r.standard_normal((h, w)).astype(np.float32)
        k = np.zeros((15, 15), np.float32); k[7, :] = 1
        M = cv2.getRotationMatrix2D((7, 7), ang, 1)
        k = cv2.warpAffine(k, M, (15, 15)); k /= k.sum()
        t += cv2.filter2D(n, -1, k)
    return cv2.GaussianBlur(t, (0, 0), .6) / 2


def pintar(img, fuerza=1.0, semilla=7):
    h, w = img.shape[:2]
    bgr = img[:, :, :3].copy()
    # 1. Manchas de color planas, bordes conservados.
    plano = cv2.pyrMeanShiftFiltering(bgr, sp=4, sr=22, maxLevel=1)
    plano = cv2.edgePreservingFilter(plano, flags=1, sigma_s=12, sigma_r=.25)
    # 2. Contorno: bordes del original, café oscuro, suave y con grosor variable.
    # Sobre la imagen ya suavizada: el cuadriculado del piso no deja rayas sueltas.
    suave = cv2.bilateralFilter(bgr, 9, 40, 9)
    gris = cv2.cvtColor(suave, cv2.COLOR_BGR2GRAY)
    bordes = cv2.Canny(gris, 50, 120).astype(np.float32) / 255
    # Quitar trazos sueltos cortos (piezas de menos de 12 px).
    nb, et, st, _ = cv2.connectedComponentsWithStats((bordes > 0).astype(np.uint8), connectivity=8)
    bordes[np.isin(et, np.where(st[:, cv2.CC_STAT_AREA] < 12)[0])] = 0
    bordes = cv2.GaussianBlur(bordes, (0, 0), .55)
    bordes *= np.clip(.85 + .25 * ruido(h, w, 24, semilla), .5, 1)
    bordes = np.clip(bordes * 2.2, 0, 1)[..., None]
    tinta = np.array([40, 44, 56], np.float32)  # café (BGR)
    f = plano.astype(np.float32)
    # 3. Gradación cálida y un poco más de saturación (como el mapa pintado).
    hsv = cv2.cvtColor(np.clip(f, 0, 255).astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32)
    hsv[..., 1] = np.clip(hsv[..., 1] * 1.22, 0, 255)
    f = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR).astype(np.float32)
    f = f * np.array([.96, 1.0, 1.03], np.float32) + np.array([0, 2, 6], np.float32)
    # Sombras hacia el violeta-café, luces hacia el crema (tono de ilustración).
    lum = cv2.cvtColor(np.clip(f, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)[..., None] / 255
    f = f * (1 - .10 * (1 - lum)) + np.array([70, 45, 50], np.float32) * .10 * (1 - lum)
    f = f + (np.array([205, 235, 248], np.float32) - f) * .04 * lum
    # 4. Pincel, manchas de acuarela y papel.
    f += (pinceladas(h, w, semilla) * 6 * fuerza)[..., None]
    f *= (1 + .03 * fuerza * ruido(h, w, 40, semilla + 1))[..., None]
    f += (ruido(h, w, 2, semilla + 2) * 2.5 * fuerza)[..., None]
    # 5. Trazo encima.
    a = bordes * .78 * fuerza
    f = f * (1 - a) + tinta * a
    out = np.clip(f, 0, 255).astype(np.uint8)
    if img.shape[2] == 4:
        out = np.dstack([out, img[:, :, 3]])
    return out


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('entrada'); ap.add_argument('salida')
    ap.add_argument('--fuerza', type=float, default=1.0)
    ap.add_argument('--recorte')
    a = ap.parse_args()
    img = cv2.imread(a.entrada, cv2.IMREAD_UNCHANGED)
    if img.ndim == 2:
        img = cv2.cvtColor(img, cv2.COLOR_GRAY2BGR)
    if a.recorte:
        x, y, w, h = map(int, a.recorte.split(','))
        img = img[y:y + h, x:x + w]
    cv2.imwrite(a.salida, pintar(img, a.fuerza))
    print('listo', a.salida)
