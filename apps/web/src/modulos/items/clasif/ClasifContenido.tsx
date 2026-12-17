import { useState } from 'react';
import type { OpcionesItems } from '@ecovita/shared';
import { PestanasGoo } from '@/kit';
import { ArbolClasif } from './Arbol';
import { PrefsClasif } from './Prefs';
import { SaludCatalogo } from './Salud';
import { UnidadesClasif } from './Unidades';
import './clasif.css';

/**
 * Clasificación, numeración y preferencias del catálogo: salud del catálogo, árbol de categorías y subcategorías, Item
 * Unidad y preferencias. ui-marco-1 (I1, Carlos 16-dic-2026): vive en Configuraciones › Maestros › Ítems.
 */
export function ClasifContenido({ op, editar, cfg }: { op: OpcionesItems | undefined; editar: boolean; cfg: boolean }) {
  const [tab, setTab] = useState('salud');
  if (!op) return <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>;
  return (
    <div className="ck-apilado">
      <PestanasGoo etiqueta="Secciones de Ítems" activa={tab} onCambiar={setTab} pestanas={[
        { valor: 'salud', etiqueta: 'Salud', icono: 'heart-pulse', color: '#059669' }, { valor: 'arbol', etiqueta: 'Clasificación', icono: 'folder-tree', color: '#0891b2' },
        { valor: 'unidades', etiqueta: 'Unidades', icono: 'ruler', color: '#d97706' }, { valor: 'prefs', etiqueta: 'Preferencias', icono: 'sliders-horizontal', color: '#7c3aed' }]} />
      {tab === 'salud' && <SaludCatalogo editar={editar} />}
      {tab === 'arbol' && <ArbolClasif op={op} editar={editar} />}
      {tab === 'unidades' && <UnidadesClasif op={op} editar={editar} />}
      {tab === 'prefs' && <PrefsClasif op={op} puede={cfg} />}
    </div>
  );
}
