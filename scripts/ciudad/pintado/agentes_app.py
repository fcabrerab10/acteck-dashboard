#!/usr/bin/env python3
"""Muñecos de los agentes para la app: de los renders .ciudad-proto/ia/render/agente_<id>_{mapa,cara}.png saca
public/ciudad/agentes/<id>.webp (de pie, vista del mapa, al doble de su tamaño) y <id>-cara.webp (panel lateral).
Uso: ~/acteck/ia/venv/bin/python scripts/ciudad/pintado/agentes_app.py"""
import os
from PIL import Image
from pintar_agentes import pinta

R, S = '.ciudad-proto/ia/render/agente_', 'public/ciudad/agentes/'
os.makedirs(S, exist_ok=True)
for a in ['ceo', 'comercial', 'mayoreo', 'kam', 'submayoreo', 'marketing']:
    pinta(f'{R}{a}_mapa.png', 230, 1.7, .8).save(f'{S}{a}.webp', quality=88, method=6)
    c = pinta(f'{R}{a}_cara.png', 192, 1.4)
    c.save(f'{S}{a}-cara.webp', quality=86, method=6)
    print(a, c.size)
