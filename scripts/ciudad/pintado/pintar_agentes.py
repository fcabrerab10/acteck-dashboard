#!/usr/bin/env python3
"""Pinta a los agentes de la Oficina con el método de la oficina (pintar_filtro) y les pone el contorno a tinta de la
silueta, que el filtro solo no ve porque el render viene recortado. pinta(ruta, alto, trazo) -> PIL RGBA."""
import os, sys
import cv2
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from pintar_filtro import pintar

TINTA = np.array([40, 44, 56], np.float32)  # la misma del filtro (BGR)


def pinta(ruta, alto, trazo=1.6, fuerza=1.0):
    im = Image.open(ruta).convert('RGBA')
    im = im.resize((round(im.width * alto / im.height), alto), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32); alfa = a[..., 3] / 255
    papel = np.array([214, 200, 178], np.float32)
    bgr = (a[..., :3] * alfa[..., None] + papel * (1 - alfa[..., None]))[..., ::-1]
    f = pintar(np.ascontiguousarray(bgr.astype(np.uint8)), fuerza).astype(np.float32)
    # silueta: distancia hacia fuera del recorte; el trazo queda por fuera y se come medio pixel por dentro
    dura = (alfa > .5).astype(np.uint8)
    fuera = cv2.distanceTransform(1 - dura, cv2.DIST_L2, 5); dentro = cv2.distanceTransform(dura, cv2.DIST_L2, 5)
    t = np.clip(trazo + .5 - fuera, 0, 1) * np.clip(1.4 - dentro, 0, 1)
    k = np.where(dura > 0, t * .85, 1)[..., None]
    f = f * (1 - k) + TINTA * k
    sal = np.where(dura > 0, 1, np.clip(trazo + .5 - fuera, 0, 1))
    return Image.fromarray(np.dstack([np.clip(f, 0, 255)[..., ::-1], sal * 255]).astype(np.uint8), 'RGBA')


if __name__ == '__main__':
    pinta(sys.argv[1], int(sys.argv[3]) if len(sys.argv) > 3 else 700).save(sys.argv[2])
