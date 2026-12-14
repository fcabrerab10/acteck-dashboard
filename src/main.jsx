import './lib/maqueta'
import { instalarGuardiaToque } from './lib/tactil'
import { vigilarCambioDeDia } from './lib/cambioDeDia'
import { StrictMode, Component } from 'react'
import { createRoot } from 'react-dom/client'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import './index.css'
import App from './App.jsx'
import { registerSW } from 'virtual:pwa-register'
import { queryClient, createIDBPersister } from './lib/queryClient'
import { CACHE_GEN } from './lib/version'
import { toast } from './components/kit/Toast'

// Con el dedo no hay «cursor encima»: nada se queda resaltado después de un toque (ver lib/tactil.js).
instalarGuardiaToque()
if (!import.meta.env.DEV) vigilarCambioDeDia()

// Aviso de versión nueva (V3). El SW se registra en modo 'prompt' (vite.config.js):
// cuando Vercel publica un build nuevo, onNeedRefresh muestra un toast persistente
// y "Recargar" activa el SW nuevo y recarga. Sin esto el usuario seguiría con el
// bundle viejo hasta cerrar todas las pestañas.
const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    toast.info('Hay una versión nueva del dashboard', { accion: 'Recargar', onAccion: () => updateSW(true), ms: 0 })
  },
  onOfflineReady() {
    toast.ok('El dashboard ya funciona sin conexión')
  },
  onRegisteredSW(_url, reg) {
    // Revisa si hay versión nueva cada 30 min y al volver a la pestaña (iOS deja la PWA abierta días).
    if (!reg) return
    setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000)
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}) })
  },
})
// Con registerType 'autoUpdate' el SW nuevo se activa solo; cuando toma el control, esta pestaña sigue con
// el código viejo. Si nadie la está mirando se recarga sola; si está en primer plano, se avisa con el toast.
// 3.89.0 (2026-10-06, Fernando en el iPad: «cada rato carga»): recargar la pestaña escondida en cuanto llega un SW
// nuevo hacía que cada deploy tirara la sesión abierta en otra app; al volver, arranque en frío. Ahora sólo se recarga
// sola si lleva ≥ 10 min escondida (nadie está a medio trabajo); si no, al volver se avisa con el toast y él decide.
let recargaPendiente = false
let escondidaDesde = document.hidden ? Date.now() : null
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { escondidaDesde = Date.now(); return }
  escondidaDesde = null
  if (recargaPendiente) toast.info('Ya está instalada la versión nueva del dashboard', { accion: 'Recargar', onAccion: () => window.location.reload(), ms: 0 })
})
navigator.serviceWorker?.addEventListener?.('controllerchange', () => {
  if (recargaPendiente) return
  recargaPendiente = true
  if (document.hidden) {
    if (escondidaDesde && Date.now() - escondidaDesde >= 10 * 60 * 1000) window.location.reload()
    return
  }
  toast.info('Ya está instalada la versión nueva del dashboard', { accion: 'Recargar', onAccion: () => window.location.reload(), ms: 0 })
})

// ── Versión vieja en el navegador ──
// Vercel no conserva los assets de deploys anteriores: si alguien tiene la app abierta con la versión
// vieja y entra a una pestaña que aún no había cargado, el chunk da 404 y React tira "Se rompió algo".
// Aquí se detecta ese caso (vite:preloadError o error de import dinámico) y, en vez del error, se
// activa el SW nuevo y se recarga. Guardia de 60 s en sessionStorage para no entrar en bucle.
// «Cannot read properties of undefined (reading 'default')» dentro de un React.lazy es la misma situación:
// el chunk viejo ya no existe y el import resuelve sin módulo (2026-09-29, Fernando lo vio tras 4 deploys seguidos).
const esErrorDeVersion = (err) => /dynamically imported module|Importing a module script failed|Loading chunk|ChunkLoadError|error loading dynamically|reading 'default'/i.test(String(err?.message || err || ''));
let recuperando = false;
async function recuperarVersion() {
  if (recuperando) return;
  recuperando = true;
  const k = 'acteck_recarga_version';
  let ultimo = 0;
  try { ultimo = Number(sessionStorage.getItem(k) || 0); } catch { /* sin storage */ }
  if (Date.now() - ultimo < 60_000) { recuperando = false; return; } // ya lo intentamos hace nada: que se vea el error
  try { sessionStorage.setItem(k, String(Date.now())); } catch { /* sin storage */ }
  try { const reg = await navigator.serviceWorker?.getRegistration(); await reg?.update(); } catch { /* sin SW */ }
  try { await updateSW(true); } catch { /* sin SW nuevo esperando */ }
  setTimeout(() => window.location.reload(), 1200);
}
window.addEventListener('vite:preloadError', (e) => { e.preventDefault(); recuperarVersion(); });

// ErrorBoundary temporal para diagnosticar crashes en producción
class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { err: null, info: null, actualizando: false }; }
  static getDerivedStateFromError(err) { return { err, actualizando: esErrorDeVersion(err) }; }
  componentDidCatch(err, info) {
    this.setState({ info });
    console.error('[App crash]', err, info);
    if (esErrorDeVersion(err)) recuperarVersion();
  }
  render() {
    if (this.state.err && this.state.actualizando) {
      return (
        <div style={{ padding: 40, fontFamily: '-apple-system, sans-serif', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, color: '#6E6E73' }}>
          <div style={{ fontSize: 17, fontWeight: 600, color: '#1D1D1F' }}>Actualizando el dashboard…</div>
          <div style={{ fontSize: 13 }}>Hay una versión nueva. Se recarga sola en un momento.</div>
          <button onClick={() => window.location.reload()} style={{ marginTop: 10, padding: '8px 18px', background: '#0071E3', color: 'white', border: 'none', borderRadius: 999, cursor: 'pointer', fontSize: 13, fontWeight: 500 }}>Recargar ahora</button>
        </div>
      );
    }
    if (this.state.err) {
      return (
        <div style={{ padding: 40, fontFamily: '-apple-system, sans-serif', background: '#FFF5F5', minHeight: '100vh' }}>
          <h1 style={{ color: '#B00020', fontSize: 24, marginBottom: 12 }}>Se rompió algo en el dashboard</h1>
          <p style={{ color: '#6E6E73', marginBottom: 16 }}>Manda esta info a Fernando para que lo arregle:</p>
          <pre style={{ background: 'white', padding: 16, borderRadius: 12, fontSize: 13, overflow: 'auto', color: '#1D1D1F', border: '1px solid rgba(0,0,0,0.08)' }}>
{String(this.state.err?.message || this.state.err)}

{this.state.err?.stack?.slice(0, 500)}

Component:
{this.state.info?.componentStack?.slice(0, 400)}
          </pre>
          <button onClick={() => window.location.reload()} style={{ marginTop: 16, padding: '10px 20px', background: '#0071E3', color: 'white', border: 'none', borderRadius: 999, cursor: 'pointer', fontSize: 14, fontWeight: 500 }}>
            Recargar
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const persister = createIDBPersister();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={{
          persister,
          maxAge: 7 * 24 * 60 * 60 * 1000, // 1 semana
          buster: CACHE_GEN,                // generación fija: un deploy NO borra la caché de datos (ver version.js)
          dehydrateOptions: {
            // No persistir queries que están fallando
            shouldDehydrateQuery: (q) => q.state.status === 'success',
          },
        }}
      >
        <App />
        {import.meta.env.DEV && <ReactQueryDevtools initialIsOpen={false} />}
      </PersistQueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
)
