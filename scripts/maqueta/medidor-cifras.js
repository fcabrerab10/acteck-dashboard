// Medidor de cifras en dinero · se pega en la página (maqueta) y deja window.__aud / __ir / __abrir / __tabs / __tab.
(() => {
  const RE = /([-−+]?)\$\s?(\d[\d,]*(?:\.\d+)?)\s?(MM|mdp|mil|K|M|B|k|m)?(?![A-Za-zÁ-ú0-9])/g;
  const letras = (s) => (s.match(/[A-Za-zÁ-úñÑ]/g) || []).length;
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    let e = el;
    for (let i = 0; e && e !== document.body && i < 30; i += 1, e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false;
      if ((cs.overflowY === 'hidden' || cs.overflowY === 'clip') && e.clientHeight === 0) return false;
    }
    return true;
  };
  const esCaja = (e) => {
    const s = getComputedStyle(e);
    const fondo = s.backgroundColor && s.backgroundColor !== 'transparent' && !/,\s*0\)$/.test(s.backgroundColor);
    return fondo || parseFloat(s.borderTopWidth) > 0 || parseFloat(s.borderLeftWidth) > 0 || e.hasAttribute('data-caja');
  };
  const cajasDe = (el) => {
    const r = [];
    let e = el.parentElement;
    for (let n = 0; e && e !== document.body && n < 14 && r.length < 3; n += 1, e = e.parentElement) if (esCaja(e)) r.push(e);
    return r;
  };
  const foto = (c) => {
    let ex = Math.max(0, c.scrollWidth - c.clientWidth);
    const t = c.getElementsByTagName('*');
    for (let i = 0; i < t.length; i += 1) { const e = t[i], w = e.clientWidth; if (w && e.scrollWidth > w + 1) ex += e.scrollWidth - w; }
    return [c.offsetHeight, c.offsetWidth, ex];
  };
  const corrida = (n) => {
    const a = [n];
    let p = n.previousSibling; while (p && p.nodeType === 3) { a.unshift(p); p = p.previousSibling; }
    let q = n.nextSibling; while (q && q.nodeType === 3) { a.push(q); q = q.nextSibling; }
    return a;
  };
  const clasifica = (num, suf) => {
    const dec = (num.split('.')[1] || '').length;
    const val = Number(num.replace(/,/g, ''));
    if (!suf) {
      if (dec === 2) return ['cent', val];
      if (dec) return ['raro', val];
      if (val >= 1000 && !/,/.test(num)) return ['raro', val];
      return ['completa', val];
    }
    if (suf === 'M') return [dec === 3 && val < 100000 ? 'abrev' : 'raro', val * 1e6];
    if (suf === 'K') {
      if (val >= 1000 || val < 1) return ['raro', val * 1e3];
      if (val >= 100) return [dec === 0 ? 'abrev' : 'raro', val * 1e3];
      return [dec <= 1 ? 'abrev' : 'raro', val * 1e3];
    }
    return ['raro', val];
  };
  const corta = (o) => (o ? `${String(o.fileName).replace(/^.*\//, '').replace(/\.jsx?$/, '')}:${o.lineNumber}` : '');
  const fuente = (el) => {
    const k = Object.keys(el).find((x) => x.startsWith('__reactFiber$'));
    let f = k && el[k];
    const r = [];
    for (let i = 0; f && i < 4 && !f._debugSource; i += 1) f = f.return;
    if (!f) return '';
    r.push(corta(f._debugSource));
    let o = f._debugOwner;
    for (let i = 0; o && i < 2; i += 1, o = o._debugOwner) if (o._debugSource) r.push(corta(o._debugSource));
    return r.filter(Boolean).join('<');
  };
  const vistos = new Set();

  window.__aud = ({ nuevo = false, todo = false } = {}) => {
    const filas = [];
    const cuenta = { completa: 0, completaGest: 0, tabla: 0, svg: 0, frase: 0, pastilla: 0 };
    const hechas = new Set();
    const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let nodo;
    const pend = [];
    while ((nodo = tw.nextNode())) { if (nodo.nodeValue && nodo.nodeValue.indexOf('$') >= 0) pend.push(nodo); }
    for (const n of pend) {
      const run = corrida(n);
      if (hechas.has(run[0])) continue;
      hechas.add(run[0]);
      const el = n.parentElement;
      if (!el || el.closest('script,style,noscript')) continue;
      if (!visible(el)) continue;
      const texto = run.map((x) => x.nodeValue).join('');
      const ms = [...texto.matchAll(RE)];
      if (!ms.length) continue;
      const resto = texto.replace(RE, '');
      const fs = Math.round(parseFloat(getComputedStyle(el).fontSize) * 10) / 10;
      // Celda de tabla = la celda más cercana es de datos; el drill que vive en una fila expandida (celda que abarca
      // varias columnas y trae mucho contenido) NO cuenta como tabla.
      const celda = el.closest('td,th');
      const enTabla = !!celda && !(celda.colSpan >= 3 && celda.getElementsByTagName('*').length > 30);
      const enSvg = !!el.closest('svg');
      const gest = el.closest('[data-largo]');
      const esFrase = letras(resto) > 12;
      const cajas = cajasDe(el);
      const c0 = cajas[0];
      const ctx = ((c0 ? c0.textContent : (el.parentElement || el).textContent) || '').replace(/\s+/g, ' ').trim().slice(0, 46);
      for (const m of ms) {
        let [cls, val] = clasifica(m[2], m[3]);
        if (m[3] && /\s(MM|mdp|mil|K|M|B|k|m)$/.test(m[0]) && cls === 'abrev') cls = 'raro';
        const base = { t: m[0], fs, cw: c0 ? Math.round(c0.clientWidth) : null, ctx, c0: c0 || el, src: fuente(el) };
        const donde = enSvg ? 'svg' : enTabla ? 'tabla' : esFrase ? 'frase' : 'caja';
        if (cls === 'raro') { filas.push({ k: 'RARO', ...base, donde }); continue; }
        if (cls === 'cent') { filas.push({ k: 'CENT', ...base, donde }); continue; }
        if (cls === 'completa') { if (gest) cuenta.completaGest += 1; else cuenta.completa += 1; if (todo) filas.push({ k: gest ? 'OKG' : 'OK', ...base, donde }); continue; }
        // abreviada con formato acordado
        if (gest) { filas.push({ k: 'GESTABREV', ...base, donde }); continue; }
        if (/^(Pill|GraficaLineas|Trazo):/.test(base.src)) { cuenta.pastilla += 1; continue; }
        if (donde !== 'caja') { cuenta[donde] += 1; if (todo) filas.push({ k: donde.toUpperCase(), ...base }); continue; }
        // ¿cabría completa? se prueba contra las cajas que la contienen
        const largo = `${m[1] || ''}$${Math.round(val).toLocaleString('en-US')}`;
        const usadas = cajas.filter((c) => c.getElementsByTagName('*').length < 6000);
        const antes = run.map((x) => x.nodeValue);
        const b = usadas.map(foto);
        run[0].nodeValue = texto.replace(m[0], largo);
        for (let i = 1; i < run.length; i += 1) run[i].nodeValue = '';
        const p = usadas.map(foto);
        run.forEach((x, i) => { x.nodeValue = antes[i]; });
        let nivel = 'no';
        for (let i = 0; i < usadas.length; i += 1) if (p[i].every((v, j) => v <= b[i][j] + 0.5)) { nivel = `c${i}`; break; }
        const pill = c0 && parseFloat(getComputedStyle(c0).borderTopLeftRadius) >= 99 && c0.clientHeight < 34;
        filas.push({ k: nivel === 'no' ? 'NOCABE' : 'CABRIA', ...base, nivel, pill: pill ? 1 : 0 });
      }
    }
    // Cuántas cifras hay en cada caja y cuál es la letra más grande: una caja con pocas cifras es un recuadro; con
    // muchas, una lista. La cifra con la letra mayor de su caja es el titular (*).
    const RE2 = /(^|[^$\d.,\w])(\d[\d,]*(?:\.\d+)?\s?(?:MM|mdp|K|M))(?![A-Za-zÁ-ú0-9])/g;
    const sinPesos = new Map();
    const tw2 = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n2;
    while ((n2 = tw2.nextNode())) {
      const t = n2.nodeValue;
      if (!t || !/\d\s?(MM|mdp|K|M)/.test(t)) continue;
      const el = n2.parentElement;
      if (!el || el.closest('script,style,noscript,svg') || !visible(el)) continue;
      const run = corrida(n2);
      const texto = run.map((x) => x.nodeValue).join('');
      for (const m of texto.matchAll(RE2)) {
        const src = fuente(el);
        if (/^(Pill|GraficaLineas|Trazo):/.test(src)) continue;
        const ll = `${src.split('<')[0]}${el.closest('table') ? '·tabla' : ''}`;
        const a = sinPesos.get(ll) || { n: 0, ej: m[2], ctx: texto.replace(/\s+/g, ' ').trim().slice(0, 40) };
        a.n += 1; sinPesos.set(ll, a);
      }
    }
    const porCaja = new Map();
    for (const f of filas) { const c = porCaja.get(f.c0) || { n: 0, max: 0 }; c.n += 1; c.max = Math.max(c.max, f.fs); porCaja.set(f.c0, c); }
    const lineas = [];
    const orden = ['CABRIA', 'CENT', 'RARO', 'GESTABREV', 'NOCABE'];
    for (const k of orden) {
      const g = filas.filter((f) => f.k === k);
      const grupos = new Map();
      for (const f of g) {
        const info = porCaja.get(f.c0) || { n: 1, max: f.fs };
        const tipo = k === 'CABRIA' || k === 'NOCABE' ? (info.n > 5 ? 'LISTA' : 'RECUADRO') : '';
        const llave = `${tipo}|${f.ctx}|${f.cw}`;
        const [s0, s1] = String(f.src || '').split('<');
        const marca = `${f.t}${f.fs >= info.max ? '*' : ''}·${f.fs}@${s0}${s1 ? `<${s1.split(':')[0] === s0.split(':')[0] ? s1.split(':')[1] : s1}` : ''}${f.nivel && f.nivel !== 'c0' && f.nivel !== 'no' ? `·${f.nivel}` : ''}${f.pill ? '·pill' : ''}${f.donde && f.donde !== 'caja' ? `·${f.donde}` : ''}`;
        if (nuevo && vistos.has(`${k}|${llave}|${marca}`)) continue;
        vistos.add(`${k}|${llave}|${marca}`);
        const a = grupos.get(llave) || { tipo, ctx: f.ctx, cw: f.cw, m: [], src: new Set() };
        a.m.push(marca); a.src.add(f.src); grupos.set(llave, a);
      }
      if (!grupos.size) continue;
      lineas.push(`## ${k} (${g.length} cifras en ${grupos.size} cajas)`);
      const lista = [...grupos.values()].sort((a, b) => (a.tipo === b.tipo ? 0 : a.tipo === 'RECUADRO' ? -1 : 1));
      lista.slice(0, 70).forEach((a) => {
        const m = a.tipo === 'LISTA' ? `${a.m.slice(0, 3).join(' ')}${a.m.length > 3 ? ` …(${a.m.length})` : ''}` : a.m.slice(0, 8).join(' ');
        lineas.push(`${a.tipo ? `${a.tipo} ` : ''}[${a.cw}] «${a.ctx.slice(0, 34)}» → ${m}`);
      });
      if (lista.length > 70) lineas.push(`… y ${lista.length - 70} cajas más`);
    }
    if (sinPesos.size) { lineas.push(`## SIN SIGNO DE PESOS (${sinPesos.size} sitios)`); [...sinPesos.entries()].slice(0, 30).forEach(([k, a]) => lineas.push(`${a.ej} ×${a.n} @${k} «${a.ctx}»`)); }
    const ancho = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    return `completas ${cuenta.completa} (+${cuenta.completaGest} medidas) · en tabla ${cuenta.tabla} · en gráfica ${cuenta.svg} · en frase ${cuenta.frase} · pastilla o lectura de gráfica ${cuenta.pastilla}${ancho > 1 ? ` · DESBORDE ${ancho}px` : ''}\n${lineas.join('\n')}`;
  };

  window.__listo = async (tope = 12000) => {
    const t0 = performance.now();
    while (performance.now() - t0 < tope) {
      const cerrada = document.querySelector('[data-puerta="cerrada"]');
      const sil = [...document.querySelectorAll('.kit-silueta, [aria-busy="true"], [data-cargando]')].some(visible);
      if (!cerrada && !sil) break;
      await espera(250);
    }
    await espera(700);
    return Math.round(performance.now() - t0);
  };
  window.__ir = async (pagina, clienteKey = null, extra) => {
    vistos.clear();
    window.dispatchEvent(new CustomEvent('acteck:navegar', { detail: { pagina, clienteKey, extra } }));
    await espera(900);
    return window.__listo();
  };
  // Abre los paneles plegados (chevron girado −90°).
  window.__abrir = async () => {
    let n = 0;
    for (let v = 0; v < 3; v += 1) {
      const ch = [...document.querySelectorAll('svg')].filter((s) => /rotate\(-90deg\)/.test(s.style.transform || '') && visible(s));
      if (!ch.length) break;
      ch.forEach((s) => { const h = s.parentElement && s.parentElement.parentElement; if (h) { h.click(); n += 1; } });
      await espera(900);
    }
    if (n) await window.__listo(8000);
    return n;
  };
  window.__tabs = () => [...document.querySelectorAll('[role="tablist"]')].filter(visible)
    .map((tl) => [...tl.querySelectorAll('[role="tab"]')].map((b) => `${b.getAttribute('aria-selected') === 'true' ? '*' : ''}${b.textContent.trim()}`).join(' | ')).join('\n');
  window.__tab = async (texto, cual = 0) => {
    const bs = [...document.querySelectorAll('[role="tab"]')].filter((b) => visible(b) && b.textContent.trim() === texto);
    if (!bs[cual]) return `sin pestaña «${texto}»`;
    bs[cual].click();
    await espera(600);
    await window.__listo(8000);
    return 'ok';
  };
  window.__clic = async (texto, sel = 'button, [role="button"], a') => {
    const b = [...document.querySelectorAll(sel)].filter((x) => visible(x) && x.textContent.trim() === texto)[0];
    if (!b) return `sin «${texto}»`;
    b.click(); await espera(600); await window.__listo(8000); return 'ok';
  };
  return 'medidor listo';
})();
