import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { DatosHonorarios } from '@ecovita/shared';
import { PestanasGoo, Vacio, nf, type Cifra } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { Acuerdos } from './Acuerdos';
import { CLAVE_HONORARIOS, honorarios } from './api';
import { Liquidaciones } from './Liquidaciones';
import { Produccion } from './Produccion';
import { QuienFactura } from './QuienFactura';
import { Simulador } from './Simulador';

/** Nómina › Honorarios (hon-1, H1): la pestaña elige el conjunto y las pestañas de abajo la vista. El simulador (hon-1b) y Quién factura (hon-2a) son de quien gestiona los honorarios (H11). Producción (hon-2b) y Liquidaciones (hon-3a) las ve quien ve los honorarios. */
const VISTAS = [{ valor: 'acuerdos', etiqueta: 'Acuerdos' }, { valor: 'produccion', etiqueta: 'Producción' }, { valor: 'liquidaciones', etiqueta: 'Liquidaciones' }, { valor: 'simulador', etiqueta: 'Simulador' }, { valor: 'ars', etiqueta: 'Quién factura' }];

/** Las tarjetas de arriba cuando la pestaña es Honorarios. */
export function cifrasHonorarios(d: DatosHonorarios | undefined): Cifra[] {
  const n = (e: string) => (d ? nf(d.medicos.filter((m) => m.estado === e).length) : '…');
  return [
    { icono: 'stethoscope', etiqueta: 'Con acuerdo propio', valor: n('propio') },
    { icono: 'percent', etiqueta: 'Con la tabla de la clínica', valor: n('clinica') },
    { icono: 'user-x', etiqueta: 'No cobran honorarios', valor: n('no_cobra') },
    { icono: 'scale', etiqueta: 'Reglas vigentes', valor: d ? nf(d.clinica.length + d.excepciones.length) : '…', nota: 'Clínica y excepciones' },
  ];
}

export function Honorarios() {
  const { datos: d, error } = useConsulta(CLAVE_HONORARIOS, honorarios);
  // hon-2a: la campana abre «?pestana=honorarios&vista=ars»
  const [sp] = useSearchParams();
  const [v, setV] = useState(() => VISTAS.find((x) => x.valor === sp.get('vista'))?.valor ?? 'acuerdos');
  if (error && !d) return <Vacio error icono="wifi-off" titulo="No se pudieron cargar los honorarios" detalle={String(error)} />;
  if (!d) return <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;
  return (
    <div className="ck-apilado">
      {/* hon-4c2b (ESP-hon4c2-001): 5 vistas no caben en un Alternar del celular; 3 o más secciones van con PestanasGoo */}
      <PestanasGoo etiqueta="Vistas de honorarios" pestanas={VISTAS} activa={v} onCambiar={setV} />
      {v === 'acuerdos' && <Acuerdos d={d} />}
      {v === 'produccion' && <Produccion d={d} />}
      {v === 'liquidaciones' && <Liquidaciones d={d} />}
      {v === 'simulador' && (d.editar ? <Simulador d={d} />
        : <Vacio icono="lock" titulo="El simulador es de quien gestiona los honorarios" detalle="Pide el permiso «Cambiar acuerdos de honorarios»." />)}
      {v === 'ars' && (d.editar ? <QuienFactura d={d} />
        : <Vacio icono="lock" titulo="Quién factura es de quien gestiona los honorarios" detalle="Pide el permiso «Cambiar acuerdos de honorarios»." />)}
    </div>
  );
}
