# Zonas pintadas de la Ciudad (4.24 · 2026-12-07)

Mismo método que Mini World: cámara ortográfica a 45° de elevación, 36° de azimut, 4 px por metro, cuadros de 1024.

1. `.env.local` con `VITE_GOOGLE_MAPS_KEY` (llave de Map Tiles API restringida a localhost:4174).
2. Copiar `captura.html` a `.ciudad-proto/` sustituyendo `__GOOGLE_KEY__` por la llave (nunca subir la llave a git) y correr `node scripts/ciudad/pintado/servidor-captura.mjs` (puerto 4174).
3. Abrir `http://localhost:4174/captura.html?lugar=<clave>&r0=-2&r1=1&c0=-2&c1=1`; guarda los cuadros en `.ciudad-proto/capturas/`. Los lugares viven en `LUGARES` dentro de `captura.html`.
4. Unir los cuadros en un mosaico y pintarlo COMPLETO de una vez (evita costuras): `python3 scripts/ciudad/pintado/pintar.py mosaico.png pintado.png` (numpy + scipy + Pillow).
5. Exportar a `public/ciudad/mapas/<zona>.webp` (calidad 78) y `<zona>-2x.webp` (mitad), y dar de alta la zona en `src/modules/ciudad/pintado/zonas.js` (ancla, r0/c0, rutas y puntos en pixeles de la imagen).

`repintar.mjs` (Gemini) queda como opción: Fernando decidió no pagar el repintado con IA.
