import { useState } from 'react';
import { Boton, Icono, PestanasGoo, useTema } from '@/kit';
import { MuestraBotones } from './MuestraBotones';
import { MuestraCapas } from './MuestraCapas';
import { MuestraModernos } from './MuestraModernos';
import { MuestraTabla } from './MuestraTabla';
import { MuestraGaleria } from './MuestraGaleria';
import { MuestraAccion } from './MuestraAccion';
import { MuestraMovimiento } from './MuestraMovimiento';
import { MuestraGraficas } from './MuestraGraficas';
import { BocetoDashboard } from './boceto-dash/BocetoDashboard';

/**
 * Muestra del kit visual (solo superadmin): todas las piezas de crm-kit en una página, para comparar
 * lado a lado con el CRM PHP en celular, tablet y escritorio, claro y oscuro. No es un módulo del CRM.
 */
export function PaginaKit() {
  const { tema, alternar } = useTema();
  const [seccion, setSeccion] = useState('botones');

  return (
    <div className="ck-page" style={{ padding: 0, minHeight: 0 }}>
      <div className="ck-container">
        <header className="ck-header">
          <div>
            <h1 className="ck-title">
              <span className="ck-title__ico">
                <Icono n="sparkles" />
              </span>
              Kit visual
            </h1>
            <p className="ck-sub">Piezas de crm-kit pasadas a React con el mismo HTML y CSS que el CRM. Solo para revisión.</p>
          </div>
          <div className="ck-actions">
            <Boton variante="ghost" icono={tema === 'dark' ? 'sun' : 'moon'} onClick={alternar}>
              {tema === 'dark' ? 'Modo claro' : 'Modo oscuro'}
            </Boton>
          </div>
        </header>

        <PestanasGoo
          etiqueta="Secciones del kit"
          activa={seccion}
          onCambiar={setSeccion}
          pestanas={[
            { valor: 'botones', etiqueta: 'Botones y controles', icono: 'sliders-horizontal', color: '#0d9488' },
            { valor: 'tabla', etiqueta: 'Tabla y filtros', icono: 'table', color: '#2563eb', contador: 3 },
            { valor: 'capas', etiqueta: 'Modal, panel y avisos', icono: 'layers', color: '#7c3aed', aviso: 'warn' },
            { valor: 'modernos', etiqueta: 'Modernos y validación', icono: 'sparkles', color: '#d97706' },
            { valor: 'galeria', etiqueta: 'Piezas nuevas', icono: 'layout-grid', color: '#0284c7' },
            { valor: 'accion', etiqueta: 'Acción y validación', icono: 'badge-check', color: '#059669' },
            { valor: 'movimiento', etiqueta: 'Movimiento', icono: 'wand-sparkles', color: '#db2777' },
            { valor: 'graficas', etiqueta: 'Gráficas 2D · 3D', icono: 'chart-column', color: '#7c3aed' },
            { valor: 'dashboard', etiqueta: 'Boceto · Dashboard', icono: 'layout-dashboard', color: '#1a66d6' },
          ]}
          paneles={{
            botones: <MuestraBotones />,
            tabla: <MuestraTabla />,
            capas: <MuestraCapas />,
            modernos: <MuestraModernos />,
            galeria: <MuestraGaleria />,
            accion: <MuestraAccion />,
            movimiento: <MuestraMovimiento />,
            graficas: <MuestraGraficas />,
            dashboard: <BocetoDashboard />,
          }}
        />
      </div>
    </div>
  );
}
