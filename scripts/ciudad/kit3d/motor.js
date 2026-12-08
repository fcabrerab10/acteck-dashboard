// Motor compartido: luces por estilo, cámara Mini World (45° / 36°), filtros y fusión de geometría estática.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { VERT, FILTROS } from './estilos.js';

export const AZ = 36 * Math.PI / 180, EL = 45 * Math.PI / 180;
export const DIRC = new THREE.Vector3(-Math.sin(AZ) * Math.cos(EL), Math.sin(EL), Math.cos(AZ) * Math.cos(EL));

// Junta en una sola malla por material todo lo que no se mueve (miles de piezas → pocas llamadas de dibujo).
export function fusionar(raiz, anim) {
  raiz.updateMatrixWorld(true);
  const antes = new Map(); raiz.traverse((o) => antes.set(o, o.matrix.clone()));
  const movil = new Set();
  for (const t of [1.37, 4.11]) { anim.forEach((f) => f(t)); raiz.traverse((o) => { o.updateMatrix(); if (!o.matrix.equals(antes.get(o))) movil.add(o); }); }
  anim.forEach((f) => f(0)); raiz.updateMatrixWorld(true);
  const grupos = new Map(), quitar = [];
  const visitar = (o) => {
    if (movil.has(o)) return;
    if (o.isMesh && !Array.isArray(o.material)) {
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.applyMatrix4(o.matrixWorld);
      const k = o.material.uuid; if (!grupos.has(k)) grupos.set(k, { m: o.material, gs: [] }); grupos.get(k).gs.push(g); quitar.push(o);
    }
    o.children.forEach(visitar);
  };
  raiz.children.forEach(visitar);
  quitar.forEach((o) => { o.parent.remove(o); o.geometry.dispose(); });
  for (const { m, gs } of grupos.values()) {
    for (let i = 0; i < gs.length; i += 4000) { const geo = mergeGeometries(gs.slice(i, i + 4000), false); if (!geo) continue; const malla = new THREE.Mesh(geo, m); malla.castShadow = malla.receiveShadow = true; raiz.add(malla); }
    gs.forEach((g) => g.dispose());
  }
}

export function montar(E, construir) {
  const s = new THREE.Scene(); s.background = new THREE.Color(E.fondo);
  const raiz = new THREE.Group(); s.add(raiz);
  const info = construir(raiz); fusionar(raiz, info.anim);
  const [cx, , cz] = info.centro, v = info.v;
  s.add(new THREE.HemisphereLight(E.cielo ?? 0xfff4e2, E.suelo ?? 0x8c7a5c, E.hemiI ?? (E.id === 'vector' ? 2 : 1.5) * E.luz));
  const sol = new THREE.DirectionalLight(E.sol ?? 0xfff0d8, E.solI ?? (E.id === 'vector' ? 1.6 : 2.4) * E.luz);
  sol.position.set(cx - 30, 60, cz - 22); sol.target.position.set(cx, 0, cz); s.add(sol.target);
  sol.castShadow = true; const m = Math.max(8, v * 2.3); Object.assign(sol.shadow.camera, { left: -m, right: m, top: m, bottom: -m, near: 1, far: 220 });
  sol.shadow.mapSize.set(4096, 4096); sol.shadow.bias = -.0004; sol.shadow.normalBias = .02; s.add(sol);
  const relleno = new THREE.DirectionalLight(0xd8e8ff, .45 * E.luz); relleno.position.set(cx + 20, 25, cz + 30); s.add(relleno);
  return { s, raiz, info };
}
export const liberar = (s) => s.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
export function camara(info, aspect) {
  const v = info.v, c = new THREE.OrthographicCamera(-v * aspect, v * aspect, v, -v, .1, 800), t = new THREE.Vector3(...info.centro);
  c.position.copy(t).addScaledVector(DIRC, 300); c.lookAt(t); return { c, t };
}
export function conPost(R, s, cam, E) {
  if (!E.post) return null;
  const comp = new EffectComposer(R); comp.addPass(new RenderPass(s, cam));
  const pass = new ShaderPass({ uniforms: { tDiffuse: { value: null }, res: { value: new THREE.Vector2(1, 1) } }, vertexShader: VERT, fragmentShader: FILTROS[E.post] });
  comp.addPass(pass); comp.addPass(new OutputPass()); return { comp, pass };
}
// Foto fija (para miniaturas): un renderer compartido, devuelve dataURL.
let RT = null;
export function foto(E, construir, W = 480, H = 300) {
  if (!RT) { RT = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); RT.shadowMap.enabled = true; RT.shadowMap.type = THREE.PCFSoftShadowMap; }
  const { s, info } = montar(E, construir), { c } = camara(info, W / H); info.anim.forEach((f) => f(3));
  const pr = E.pr * 1.4; RT.setPixelRatio(pr); RT.setSize(W, H, false);
  const post = conPost(RT, s, c, E);
  if (post) { post.comp.setPixelRatio(pr); post.comp.setSize(W, H); post.pass.uniforms.res.value.set(RT.domElement.width, RT.domElement.height); post.comp.render(); post.comp.dispose(); } else RT.render(s, c);
  const url = RT.domElement.toDataURL('image/webp', .9); liberar(s); return url;
}
