// Pestaña cerrada por ahora: sólo el aviso «Próximamente» (web y celular). La pantalla original sigue en el repo.
import React from 'react';
import { Clock } from 'lucide-react';
import { useTheme } from '../lib/themeContext';
import { Vacio } from './kit';

export default function Proximamente({ titulo = 'Próximamente', sub = 'Estamos trabajando en esta pestaña.' }) {
  const { theme } = useTheme();
  return (
    <div style={{ margin: '6px 4px', padding: 16, borderRadius: 28, background: theme.surface, minHeight: 'min(60vh, 420px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Vacio icon={Clock} titulo={titulo} sub={sub} />
    </div>
  );
}
