// Sirve los estudios 3D y guarda los renders que manda la página (POST /guardar?nombre=x.png).
// Uso: node scripts/ciudad/pintado/servidor-render.mjs  →  http://localhost:4181/detalle/render.html?escena=cedis
import http from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, extname, normalize, basename } from 'node:path';
import { homedir } from 'node:os';

const RAIZ = join(homedir(), 'acteck/ciudad/scripts/ciudad/kit3d');
const SALIDA = join(homedir(), 'acteck/ciudad/.ciudad-proto/ia/render');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp' };
await mkdir(SALIDA, { recursive: true });

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'POST' && url.pathname === '/guardar') {
    const nombre = basename(url.searchParams.get('nombre') || 'render.png').replace(/[^\w.-]/g, '_');
    const partes = []; for await (const p of req) partes.push(p);
    await writeFile(join(SALIDA, nombre), Buffer.concat(partes));
    console.log('guardado', nombre); res.end('ok'); return;
  }
  const ruta = normalize(join(RAIZ, url.pathname === '/' ? 'index.html' : url.pathname));
  if (!ruta.startsWith(RAIZ)) { res.writeHead(403).end(); return; }
  try { const d = await readFile(ruta); res.writeHead(200, { 'content-type': TIPOS[extname(ruta)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(d); }
  catch { res.writeHead(404).end('no'); }
}).listen(+(process.env.PUERTO || 4181), () => console.log('render listo'));
