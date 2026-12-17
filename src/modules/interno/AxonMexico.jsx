// Axon de México — nueva empresa para gestionar todos los e-commerce (Mercado Libre, Amazon, etc.) que antes vivían
// como "clientes" dentro de Acteck. Arranca como aviso y se irá llenando conforme se migren los flujos.
// Estilo v5 (2026-12-17): recuadro sin líneas, una tarjeta protagonista y los canales como cuadros de relleno.
import React from 'react';
import { ShoppingCart } from 'lucide-react';
import { useTheme } from '../../lib/themeContext';
import { Pill } from '../../components/kit';
import { Recuadro, Cifras, RELLENO } from '../../components/kit/EstiloV5';

const CANALES = [
  { nombre: 'Mercado Libre', descripcion: 'Marketplace principal; antes vivía bajo Acteck.', estado: 'Pendiente de migrar', tone: 'orange' },
  { nombre: 'Amazon', descripcion: 'Por habilitar.', estado: 'Próximamente', tone: 'gray' },
  { nombre: 'Tienda propia', descripcion: 'Shopify o sitio directo a consumidor.', estado: 'Por definir', tone: 'gray' },
];

export default function AxonMexico() {
  const { theme } = useTheme();
  return (
    <Recuadro>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <Cifras cols={2} cifras={[{ pro: true, eti: 'Axon de México · gestión consolidada de e-commerce', v: 'Empresa en constitución',
          nota: 'Es la nueva empresa para llevar todos los canales de e-commerce desde un solo lugar. Por ahora este módulo está vacío; las pestañas (Mercado Libre, Amazon, etc.) se irán pasando conforme se habiliten.' }]} />
        <div style={{ fontSize: 13, fontWeight: 600, padding: '6px 6px 0' }}>Canales planeados</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: 10 }}>
          {CANALES.map((c) => (
            <div key={c.nombre} style={{ background: RELLENO, borderRadius: 22, padding: '13px 14px', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 14, fontWeight: 600 }}><ShoppingCart size={15} style={{ color: theme.textMuted }} />{c.nombre}</span>
                <Pill tone={c.tone} size="xs">{c.estado}</Pill>
              </div>
              <span style={{ fontSize: 12, color: theme.textMuted }}>{c.descripcion}</span>
            </div>
          ))}
        </div>
      </div>
    </Recuadro>
  );
}
