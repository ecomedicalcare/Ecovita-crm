import { useState } from 'react';
import { NOMBRE_QUIEN, tienePermiso } from '@ecovita/shared';
import { Boton, BotonIcono } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_HONORARIOS, honorarios } from '../../nomina/honorarios/api';
import { ModalMedicoArs, type ArsAbierta } from '../../nomina/honorarios/ModalMedicoArs';
import { Caja, Vacia } from '../piezas';
import { RENGLON, RENGLONES } from '../clases';

/**
 * ARS y códigos del médico en su ficha (hon-2a, A1): por ARS, su código de prestador y quién le factura. Sin fila, le
 * factura la clínica. Lo ve quien ve los honorarios y lo cambia quien los gestiona (decide qué se le liquida).
 */
export function ArsMedico({ id, nombre }: { id: number; nombre: string }) {
  const { usuario } = useAuth();
  const ver = tienePermiso(usuario?.permisos ?? [], usuario?.rol, 'puede_ver_honorarios');
  const { datos: d } = useConsulta(CLAVE_HONORARIOS, honorarios, { activa: ver });
  const [abierta, setAbierta] = useState<ArsAbierta | null>(null);
  if (!ver || !d) return null;
  const filas = d.medico_ars.filter((x) => x.medico_id === id);
  return (
    <Caja ico="landmark" titulo="ARS y códigos">
      {filas.length ? <ul className={RENGLONES} aria-label={`ARS de ${nombre}`}>
        {filas.map((x) => <li key={x.ars_id} className={RENGLON}>
          <span className="min-w-0 flex-1"><b>{x.ars}</b><small className="block text-muted-foreground">Le factura {NOMBRE_QUIEN[x.factura].toLowerCase()}
            {x.codigo ? ` · código ${x.codigo}` : ' · sin código anotado'}</small></span>
          {d.editar && <BotonIcono icono="pencil" etiqueta={`Cambiar ${x.ars}`}
            onClick={() => setAbierta({ medico_id: id, ars_id: x.ars_id, codigo: x.codigo, factura: x.factura, existe: true })} />}
        </li>)}
      </ul> : <Vacia ico="landmark" txt="Sin ARS anotadas: a todas les factura la clínica." />}
      {d.editar && <Boton tamano="sm" icono="plus" className="justify-self-start" onClick={() => setAbierta({ medico_id: id, ars_id: null, codigo: null, factura: 'medico', existe: false })}>Anotar una ARS</Boton>}
      <ModalMedicoArs abierta={abierta} medicos={[{ id, nombre }]} ars={d.ars.filter((a) => !filas.some((x) => x.ars_id === a.id) || a.id === abierta?.ars_id)} onCerrar={() => setAbierta(null)} />
    </Caja>
  );
}
