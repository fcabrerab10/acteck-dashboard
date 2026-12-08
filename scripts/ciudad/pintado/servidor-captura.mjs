// Servidor local de la captura: sirve .ciudad-proto/ en el puerto 4174 (permitido por la llave de Google)
// y guarda en .ciudad-proto/capturas/ las fotos que le manda la página (POST /guardar?nombre=r0c0.png).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const raiz = '/Users/mbappejr/acteck/ciudad/.ciudad-proto';
const salida = path.join(raiz, 'capturas');
fs.mkdirSync(salida, { recursive: true });
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://localhost');
  if (req.method === 'POST' && u.pathname === '/guardar') {
    const nombre = path.basename(u.searchParams.get('nombre') || 'sin-nombre.png');
    const partes = [];
    req.on('data', (d) => partes.push(d));
    req.on('end', () => {
      const cuerpo = Buffer.concat(partes).toString();
      fs.writeFileSync(path.join(salida, nombre), Buffer.from(cuerpo.replace(/^data:image\/\w+;base64,/, ''), 'base64'));
      console.log('guardada', nombre);
      res.end('ok');
    });
    return;
  }
  let f = path.join(raiz, decodeURIComponent(u.pathname));
  if (!f.startsWith(raiz)) { res.statusCode = 403; return res.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f += '.html';
  if (!fs.existsSync(f)) { res.statusCode = 404; return res.end('no existe'); }
  res.setHeader('Content-Type', tipos[path.extname(f)] || 'application/octet-stream');
  fs.createReadStream(f).pipe(res);
}).listen(4174, () => console.log('captura en http://localhost:4174'));
