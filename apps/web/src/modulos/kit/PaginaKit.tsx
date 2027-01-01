import { lazy, Suspense, useState } from 'react';
import { Boton, Icono, PestanasGoo, useTema } from '@/kit';
import { MuestraBase } from './MuestraBase';
import { MuestraBotones } from './MuestraBotones';
import { MuestraCapas } from './MuestraCapas';
import { MuestraModernos } from './MuestraModernos';
import { MuestraTabla } from './MuestraTabla';
import { MuestraGaleria } from './MuestraGaleria';
import { MuestraAccion } from './MuestraAccion';
import { MuestraMovimiento } from './MuestraMovimiento';
import { MuestraCatalogoMov } from './MuestraCatalogoMov';
import { MuestraGraficas } from './MuestraGraficas';

// Las primitivas de shadcn (Radix) se cargan solo al abrir su pestaña.
const MuestraPrimitivas = lazy(() => import('./primitivas/MuestraPrimitivas'));
// Kit vs shadcn: los componentes de shadcn que aún no se usan, al lado de su pieza del kit (carga aparte).
const MuestraComparar = lazy(() => import('./comparar/MuestraComparar'));
// Piezas comunes del CRM (criterios de homogeneidad), en revisión con Carlos.
const MuestraComunes = lazy(() => import('./comunes/MuestraComunes'));
// Fecha y hora del kit (Carlos, 2-dic-2026).
const MuestraTiempo = lazy(() => import('./MuestraTiempo'));
// Controles de ui-2 con todos sus estados (fase 3, 10-dic-2026).
const MuestraControles = lazy(() => import('./controles/MuestraControles'));
// Boceto de la Papelera general (pap-0, 1-ene-2027), para que Carlos lo apruebe antes de construirla.
const MuestraPapelera = lazy(() => import('./papelera/MuestraPapelera'));

/**
 * Muestra del kit visual (solo superadmin): todas las piezas de crm-kit en una página, para comparar
 * lado a lado con el CRM PHP en celular, tablet y escritorio, claro y oscuro. No es un módulo del CRM.
 */
export function PaginaKit() {
  const { tema, alternar } = useTema();
  const [seccion, setSeccion] = useState('base');

  return (
    <div className="ck-page" style={{ padding: 0, minHeight: 0 }}>
      <div className="ck-container">
        <header className="ck-header">
          <div>
            <h1 className="ck-title">
              <span className="ck-title__ico">
                <Icono n="sparkles" />
              </span>
              Kit de diseño
            </h1>
            <p className="ck-sub">
              Piezas del kit de Ecognia, para revisión.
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
            { valor: 'base', etiqueta: 'Base', icono: 'ruler' },
            { valor: 'controles', etiqueta: 'Controles', icono: 'square-check' },
            { valor: 'botones', etiqueta: 'Botones y controles', icono: 'sliders-horizontal' },
            { valor: 'tabla', etiqueta: 'Tabla y filtros', icono: 'table', contador: 3 },
            { valor: 'capas', etiqueta: 'Modal, panel y avisos', icono: 'layers', aviso: 'warn' },
            { valor: 'modernos', etiqueta: 'Modernos y validación', icono: 'sparkles' },
            { valor: 'galeria', etiqueta: 'Piezas nuevas', icono: 'layout-grid' },
            { valor: 'accion', etiqueta: 'Acción y validación', icono: 'badge-check' },
            { valor: 'movimiento', etiqueta: 'Movimiento', icono: 'wand-sparkles' },
            { valor: 'graficas', etiqueta: 'Gráficas 2D · 3D', icono: 'chart-column' },
            { valor: 'primitivas', etiqueta: 'Primitivas nuevas', icono: 'shapes' },
            { valor: 'comparar', etiqueta: 'Kit vs shadcn', icono: 'git-compare' },
            { valor: 'comunes', etiqueta: 'Piezas comunes', icono: 'shapes' },
            { valor: 'tiempo', etiqueta: 'Fecha y hora', icono: 'calendar-clock' },
            { valor: 'papelera', etiqueta: 'Boceto: Papelera', icono: 'trash-2' },
          ]}
          paneles={{
            base: <MuestraBase />,
            controles: (
              <Suspense fallback={null}>
                <MuestraControles />
              </Suspense>
            ),
            botones: <MuestraBotones />,
            tabla: <MuestraTabla />,
            capas: <MuestraCapas />,
            modernos: <MuestraModernos />,
            galeria: <MuestraGaleria />,
            accion: <MuestraAccion />,
            movimiento: <><MuestraCatalogoMov /><MuestraMovimiento /></>,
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
            tiempo: (
              <Suspense fallback={null}>
                <MuestraTiempo />
              </Suspense>
            ),
            papelera: (
              <Suspense fallback={null}>
                <MuestraPapelera />
              </Suspense>
            ),
          }}
        />
      </div>
    </div>
  );
}
