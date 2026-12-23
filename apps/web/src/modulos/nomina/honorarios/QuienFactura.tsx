import { useState } from 'react';
import { DIAS_SIN_ENVIAR, NOMBRE_QUIEN, type DatosHonorarios, type FilaQuienFactura } from '@ecovita/shared';
import { Apilado, Boton, BotonIcono, Celda, CeldaAcciones, nf, Tabla, toast, Vacio } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { APOYO } from '../clases';
import { Bloque } from '../ponche/Horarios';
import { fechaCorta } from './ReglasTabla';
import { CLAVE_QUIEN_FACTURA, guardarMedicoArs, quienFactura } from './api';
import { ModalMedicoArs, type ArsAbierta } from './ModalMedicoArs';
import { Insignia } from '@/components/ecognia/Insignias';

/**
 * Honorarios › Quién factura (hon-2a, A2 y A4): por médico y ARS, las citas con cobertura de los últimos 6 meses y si la
 * clínica las envió a la ARS. De ahí sale una sugerencia que una persona confirma con un clic: nada cambia solo. El choque
 * (cobro doble o citas sin enviar) se marca aquí y sale en la campana.
 */
const COLS = 'minmax(11rem, 1.4fr) minmax(9rem, 1fr) minmax(10rem, 1.2fr) minmax(8rem, .9fr) minmax(10rem, 1.1fr) 6rem';
const CHOQUE = { doble: 'Posible cobro doble', sin_enviar: 'Citas sin enviar a la ARS' } as const;
const pendiente = (f: FilaQuienFactura) => !!f.sugerida && f.sugerida !== (f.anotado ?? 'clinica');

export function QuienFactura({ d }: { d: DatosHonorarios }) {
  const { datos: q, error } = useConsulta(CLAVE_QUIEN_FACTURA, quienFactura);
  const [abierta, setAbierta] = useState<ArsAbierta | null>(null);
  const [ocupado, setOcupado] = useState('');
  const medicos = d.medicos.map((m) => ({ id: m.medico_id, nombre: m.nombre }));
  if (error && !q) return <Vacio error icono="wifi-off" titulo="No se pudo leer quién factura" detalle={String(error)} />;
  if (!q) return <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;
  const choques = q.filas.filter((f) => f.choque).length;
  const confirmarSugerencia = async (f: FilaQuienFactura) => {
    setOcupado(`${f.medico_id}-${f.ars_id}`);
    try { toast('ok', (await guardarMedicoArs({ medico_id: f.medico_id, ars_id: f.ars_id, codigo: f.codigo, factura: f.sugerida! })).mensaje); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(''); }
  };
  return (
    <Apilado>
      <p className={APOYO}>Quien tiene el contrato con la ARS es quien le factura. Ecognia lo sugiere con las citas con seguro del {fechaCorta(q.desde)} al {fechaCorta(q.hasta)}:
        si la clínica envió casi todas a la ARS, le factura la clínica; si casi ninguna, el médico. Las de los últimos {DIAS_SIN_ENVIAR} días todavía no cuentan.</p>
      <Bloque titulo={`Médicos y ARS${choques ? ` · ${choques} por revisar` : ''}`} icono="landmark"
        accion={q.editar && <Boton tamano="sm" icono="plus" onClick={() => setAbierta({ medico_id: null, ars_id: null, codigo: null, factura: 'medico', existe: false })}>Anotar una ARS</Boton>}>
        {q.filas.length ? <Tabla etiqueta="Quién le factura a cada ARS" cols={COLS} acciones={q.editar}
          cabeceras={['Médico', 'ARS', { texto: 'Citas con seguro', num: true }, 'Anotado', 'Sugerencia']}>
          {q.filas.map((f) => <div key={`${f.medico_id}-${f.ars_id}`} role="row" className="ck-fila">
            <div className="ck-fila__main ck-fila__t" role="cell"><b>{f.medico}</b>
              {f.choque && <Insignia tono="aviso" className="mt-2 self-start whitespace-normal">{CHOQUE[f.choque]}</Insignia>}</div>
            <Celda etiqueta="ARS">{f.ars}{f.codigo && <small className="block text-muted-foreground">Código {f.codigo}</small>}</Celda>
            <Celda etiqueta="Citas con seguro" num><span className="tabular-nums">{nf(f.citas)}</span>
              <small className="block text-muted-foreground">{nf(f.enviadas)} enviadas · {nf(f.sin_enviar)} sin enviar{f.recientes ? ` · ${nf(f.recientes)} recientes` : ''}</small></Celda>
            <Celda etiqueta="Anotado">{f.anotado ? NOMBRE_QUIEN[f.anotado] : <span className="text-muted-foreground">La clínica (sin anotar)</span>}</Celda>
            <Celda etiqueta="Sugerencia">{f.sugerida ? NOMBRE_QUIEN[f.sugerida] : <span className="text-muted-foreground">{f.citas < 3 ? 'Pocas citas' : 'Mezclado: decide usted'}</span>}
              {q.editar && pendiente(f) && <Boton tamano="sm" icono="check" className="mt-2 self-start" ocupado={ocupado === `${f.medico_id}-${f.ars_id}`}
                onClick={() => void confirmarSugerencia(f)}>Confirmar</Boton>}</Celda>
            {q.editar && <CeldaAcciones><BotonIcono icono="pencil" etiqueta={`Cambiar ${f.ars} de ${f.medico}`}
              onClick={() => setAbierta({ medico_id: f.medico_id, ars_id: f.ars_id, codigo: f.codigo, factura: f.anotado ?? 'clinica', existe: !!f.anotado })} /></CeldaAcciones>}
          </div>)}
        </Tabla> : <Vacio icono="landmark" titulo="Sin citas con seguro en 6 meses" detalle="Cuando haya citas completadas con ARS, aquí sale quién le factura a cada una." />}
      </Bloque>
      <ModalMedicoArs abierta={abierta} medicos={medicos} ars={d.ars} onCerrar={() => setAbierta(null)} />
    </Apilado>
  );
}
