// Medidor de cifras del CELULAR (sólo desarrollo, se carga a mano en la maqueta):
//
//   http://localhost:5173/?maqueta=duo  a 430 × 932
//   await import('/scripts/maqueta/medidor-movil.js?t=' + Date.now())
//   await __revM('sellIn')            → qué cifras salen completas, cuáles abreviadas y cuáles CORTADAS
//   await __revM('home', 'digitalife')
//   __tabM('Sell Out')                → toca un chip / segmento de la pantalla de encima
//
// Mira sólo la pantalla de ENCIMA de la pestaña activa (las de abajo siguen montadas). Reporta:
//   desb            cifras cortadas por «…», por un tope de renglones o que se salen de su recuadro
//   medidasAbrev    <Monto> que midió y decidió abreviar (no cabía)
//   medidasCompl    cuántos <Monto> salieron completos
//   sueltasGrandes  cifras abreviadas de 15 px o más que NO pasan por <Monto> (candidatas a revisar)
//   sueltasChicas   cuántas abreviadas chicas hay (listas, tablas, pastillas: van abreviadas a propósito)
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

function cima() {
  const tab = [...document.querySelectorAll('[data-tab]')].find((t) => getComputedStyle(t).display !== 'none');
  if (!tab) return document.body;
  const ps = tab.querySelectorAll('[data-pantalla]');
  return ps[ps.length - 1] || tab;
}

function cifras(raiz) {
  const res = [];
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode())) {
    const t = n.nodeValue;
    if (!/\$\s?[\d,.]+/.test(t)) continue;
    const el = n.parentElement;
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden') continue;
    const m = el.closest('[data-largo]');
    const abre = /\$\s?-?[\d.]+\s?[KM]\b/.test(t);
    res.push(`${m ? `M${m.dataset.nivel || ''}` : 'T'}${abre ? ' ABREV ' : ' COMPL '}${Math.round(parseFloat(cs.fontSize))}px ${t.trim().slice(0, 70)}`);
  }
  return res;
}

function cortadas(raiz) {
  const out = [];
  raiz.querySelectorAll('[data-largo]').forEach((s) => {
    const r = s.getBoundingClientRect();
    if (!r.width) return;
    let p = s.parentElement;
    while (p && p !== document.body) {
      const cs = getComputedStyle(p);
      if (/hidden|clip/.test(cs.overflowX)) {
        const pr = p.getBoundingClientRect();
        if (r.right > pr.right + 1 || r.left < pr.left - 1) out.push(`CORTADA ${s.textContent} [${Math.round(r.right - pr.right)}px] en «${(p.textContent || '').slice(0, 60)}»`);
        break;
      }
      p = p.parentElement;
    }
  });
  raiz.querySelectorAll('*').forEach((e) => {
    if (!e.clientWidth || e.children.length > 3 || !/\$/.test(e.textContent)) return;
    const cs = getComputedStyle(e);
    if (cs.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1) out.push(`ELIPSIS «${e.textContent.slice(0, 70)}» ${e.scrollWidth}>${e.clientWidth}`);
    if (cs.webkitLineClamp && cs.webkitLineClamp !== 'none' && e.scrollHeight > e.clientHeight + 2) out.push(`TOPE «${e.textContent.slice(0, 70)}» ancho ${e.clientWidth}`);
  });
  const sc = raiz.querySelector(':scope > div') || raiz;
  if (sc.scrollWidth > sc.clientWidth + 1) out.push(`PANTALLA se desplaza de lado ${sc.scrollWidth}>${sc.clientWidth}`);
  return [...new Set(out)];
}

function leer(etiqueta) {
  const raiz = cima();
  const c = cifras(raiz);
  return {
    pag: etiqueta,
    titulo: (raiz.innerText || '').replace(/\n+/g, ' | ').slice(0, 60),
    desb: cortadas(raiz),
    medidasAbrev: c.filter((x) => /^M\d? ABREV/.test(x)),
    medidasCompl: c.filter((x) => /^M\d? COMPL/.test(x)).length,
    sueltasGrandes: c.filter((x) => /^T ABREV (1[5-9]|[2-9]\d)px/.test(x)),
    sueltasChicas: c.filter((x) => /^T ABREV ([0-9]|1[0-4])px/.test(x)).length,
  };
}

window.__cimaM = cima;
window.__leerM = leer;
window.__revM = async (pagina, clienteKey, extra, ms = 3500) => {
  if (pagina) {
    window.dispatchEvent(new CustomEvent('acteck:navegar', { detail: { pagina, clienteKey: clienteKey || null, extra: extra || undefined } }));
    await espera(ms);
  }
  return leer(`${pagina || ''}${clienteKey ? `/${clienteKey}` : ''}`);
};
// Toca un botón (chip, segmento, fila) de la pantalla de encima por su texto y vuelve a leer.
window.__tabM = async (texto, ms = 2500) => {
  const raiz = cima();
  const b = [...raiz.querySelectorAll('button, [role="button"], [role="tab"]')].find((e) => e.textContent.trim() === texto && e.getBoundingClientRect().width > 0);
  if (!b) return { pag: texto, error: 'no hay botón con ese texto' };
  b.click();
  await espera(ms);
  return leer(texto);
};
window.__esperaM = espera;
