import { useState } from 'react';
import type { OpcionesItems } from '@ecovita/shared';
import { Modal, PestanasGoo } from '@/kit';
import { ArbolClasif } from './Arbol';
import { PrefsClasif } from './Prefs';
import { SaludCatalogo } from './Salud';
import { UnidadesClasif } from './Unidades';

/**
 * Clasificación, numeración y preferencias del catálogo (la pestaña Ítems de Configuraciones del CRM, que aún no está
 * migrada): salud del catálogo, árbol de categorías y subcategorías, Item Unidad y preferencias.
 */
export function ModalClasif({ abierto, op, editar, cfg, onCerrar }: { abierto: boolean; op: OpcionesItems | undefined; editar: boolean; cfg: boolean; onCerrar: () => void }) {
  const [tab, setTab] = useState('salud');
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} tamano="lg" icono="folder-tree" titulo="Clasificación y numeración" subtitulo="Categorías, subcategorías, unidades, numeración ITM y preferencias del catálogo.">
      {!op ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : (
        <div className="ck-apilado">
          <PestanasGoo etiqueta="Secciones" activa={tab} onCambiar={setTab} pestanas={[
            { valor: 'salud', etiqueta: 'Salud', icono: 'heart-pulse', color: '#059669' }, { valor: 'arbol', etiqueta: 'Clasificación', icono: 'folder-tree', color: '#0891b2' },
            { valor: 'unidades', etiqueta: 'Unidades', icono: 'ruler', color: '#d97706' }, { valor: 'prefs', etiqueta: 'Preferencias', icono: 'sliders-horizontal', color: '#7c3aed' }]} />
          {tab === 'salud' && <SaludCatalogo editar={editar} />}
          {tab === 'arbol' && <ArbolClasif op={op} editar={editar} />}
          {tab === 'unidades' && <UnidadesClasif op={op} editar={editar} />}
          {tab === 'prefs' && <PrefsClasif op={op} puede={cfg} />}
        </div>)}
    </Modal>
  );
}
