import { useState } from 'react';
import type { DatosHonorarios } from '@ecovita/shared';
import { Alternar, Vacio, nf, type Cifra } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { Acuerdos } from './Acuerdos';
import { CLAVE_HONORARIOS, honorarios } from './api';
import { Simulador } from './Simulador';

/** Nómina › Honorarios (hon-1, H1): la pestaña elige el conjunto y el Alternar la vista. El simulador (hon-1b) es de quien gestiona los honorarios (H11). Producción y liquidaciones llegan en hon-2 y hon-3. */
const VISTAS = [{ valor: 'acuerdos', etiqueta: 'Acuerdos' }, { valor: 'simulador', etiqueta: 'Simulador' }];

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
  const [v, setV] = useState('acuerdos');
  if (error && !d) return <Vacio error icono="wifi-off" titulo="No se pudieron cargar los honorarios" detalle={String(error)} />;
  if (!d) return <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;
  return (
    <div className="ck-apilado">
      <Alternar className="self-start" etiqueta="Vista de honorarios" opciones={VISTAS} valor={v} onCambiar={setV} />
      {v === 'acuerdos' && <Acuerdos d={d} />}
      {v === 'simulador' && (d.editar ? <Simulador d={d} />
        : <Vacio icono="lock" titulo="El simulador es de quien gestiona los honorarios" detalle="Pide el permiso «Cambiar acuerdos de honorarios»." />)}
    </div>
  );
}
