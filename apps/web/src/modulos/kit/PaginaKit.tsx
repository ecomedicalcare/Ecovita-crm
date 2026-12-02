import { lazy, Suspense, useState } from 'react';
import { Boton, Icono, PestanasGoo, useTema } from '@/kit';
import { MuestraBotones } from './MuestraBotones';
import { MuestraCapas } from './MuestraCapas';
import { MuestraModernos } from './MuestraModernos';
import { MuestraTabla } from './MuestraTabla';
import { MuestraGaleria } from './MuestraGaleria';
import { MuestraAccion } from './MuestraAccion';
import { MuestraMovimiento } from './MuestraMovimiento';
import { MuestraGraficas } from './MuestraGraficas';

// Las primitivas de shadcn (Radix) se cargan solo al abrir su pestaña.
const MuestraPrimitivas = lazy(() => import('./primitivas/MuestraPrimitivas'));
// Kit vs shadcn: los componentes de shadcn que aún no se usan, al lado de su pieza del kit (carga aparte).
const MuestraComparar = lazy(() => import('./comparar/MuestraComparar'));
// Piezas comunes del CRM (criterios de homogeneidad), en revisión con Carlos.
const MuestraComunes = lazy(() => import('./comunes/MuestraComunes'));
// Propuestas de la ventana «Nueva cita» (Carlos, 2-dic-2026).
const MuestraCita = lazy(() => import('./cita/MuestraCita'));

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
            <p className="ck-sub">
              Piezas de crm-kit pasadas a React con el mismo HTML y CSS que el CRM. Solo para revisión.
            </p>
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
            { valor: 'primitivas', etiqueta: 'Primitivas nuevas', icono: 'shapes', color: 'var(--ck-acc)' },
            { valor: 'comparar', etiqueta: 'Kit vs shadcn', icono: 'git-compare', color: 'var(--ck-acc)' },
            { valor: 'comunes', etiqueta: 'Piezas comunes', icono: 'shapes', color: 'var(--ck-acc)' },
            { valor: 'cita', etiqueta: 'Nueva cita', icono: 'calendar-plus', color: 'var(--ck-acc)' },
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
            primitivas: (
              <Suspense fallback={null}>
                <MuestraPrimitivas />
              </Suspense>
            ),
            comparar: (
              <Suspense fallback={null}>
                <MuestraComparar />
              </Suspense>
            ),
            comunes: (
              <Suspense fallback={null}>
                <MuestraComunes />
              </Suspense>
            ),
            cita: (
              <Suspense fallback={null}>
                <MuestraCita />
              </Suspense>
            ),
          }}
        />
      </div>
    </div>
  );
}
