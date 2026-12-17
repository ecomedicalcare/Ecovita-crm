import { useState } from 'react';
import { Boton, BotonIcono, Celda, Modal, Tabla, Vacio, confirmar, money, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { Campo } from '../ficha/FormDatos';
import { APOYO, CAMPOS } from '../clases';
import { claveConstancias, constancias, enviarConstancia } from './api';
import { imprimirConstancia } from './imprimirLiq';

/**
 * Constancias anuales de retención (hon-4a2, P6 aprobada por Carlos el 17-dic-2026): los médicos con liquidaciones
 * pagadas en el año, con lo retenido, para imprimirle o mandarle a cada uno su constancia por el enlace privado.
 */
const COLS = 'minmax(12rem, 1.8fr) minmax(8rem, 1fr) 7rem';

export function ModalConstancias({ abierto, anioInicial, onCerrar }: { abierto: boolean; anioInicial: number; onCerrar: () => void }) {
  const [anio, setAnio] = useState(anioInicial);
  const [ocupado, setOcupado] = useState(0);
  const valido = anio >= 2020 && anio <= 2100;
  const clave = claveConstancias(anio);
  const { datos: r, error } = useConsulta(clave, () => constancias(clave), { activa: abierto && valido });
  if (!abierto) return null;
  const imprimir = (medico_id: number) => void imprimirConstancia({ medico_id, anio }).catch((e: Error) => toast('error', e.message));
  const enviar = async (medico_id: number, medico: string) => {
    if (!(await confirmar({ title: `¿Enviar la constancia ${anio} a ${medico}?`, text: 'Le llega por correo un enlace personal que sirve una sola vez y vence en 7 días.',
      icon: 'question', confirmButtonText: 'Enviar' })).isConfirmed) return;
    setOcupado(medico_id);
    try { toast('ok', (await enviarConstancia({ medico_id, anio })).mensaje); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(0); }
  };
  return (
    <Modal abierto onCerrar={onCerrar} icono="file-badge" tamano="lg" titulo="Constancias de retención" pie={<Boton onClick={onCerrar}>Cerrar</Boton>}>
      <div className="ck-apilado">
        <div className="flex flex-col gap-2">
          <div className={CAMPOS}>
            <Campo etiqueta="Año"><input type="number" inputMode="numeric" className="ck-input" min={2020} max={2100} value={anio} onChange={(e) => setAnio(Number(e.target.value))} /></Campo>
          </div>
          <p className={APOYO}>Cuenta cada liquidación en el año de su primer pago, como el IR-17. Al médico sin correo en su ficha se le imprime.</p>
        </div>
        {!valido ? <Vacio icono="calendar-search" titulo="Escriba un año desde 2020" />
          : error && !r ? <Vacio error icono="wifi-off" titulo="No se pudieron cargar las constancias" detalle={String(error)} />
          : !r ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>
          : r.medicos.length ? <Tabla etiqueta={`Constancias de ${anio}`} cols={COLS} cabeceras={['Médico', { texto: 'ISR retenido', num: true }]}>
            {r.medicos.map((m) => <div key={m.medico_id} role="row" className="ck-fila">
              <div className="ck-fila__main ck-fila__t" role="cell"><b>{m.medico}</b>
                <small>{m.liquidaciones} {m.liquidaciones === 1 ? 'liquidación pagada' : 'liquidaciones pagadas'}{m.enviada ? ` · enviada el ${m.enviada.split('-').reverse().join('/')}` : ''}{m.correo ? '' : ' · sin correo'}</small></div>
              <Celda etiqueta="ISR retenido" num><span className="tabular-nums">{m.retencion ? money(m.retencion) : '—'}</span></Celda>
              <div className="ck-fila__acts" role="cell">
                <BotonIcono icono="printer" etiqueta={`Imprimir la constancia de ${m.medico}`} onClick={() => imprimir(m.medico_id)} />
                {r.gestiona && m.correo && <BotonIcono icono="mail" etiqueta={`Enviar la constancia a ${m.medico}`} disabled={ocupado === m.medico_id}
                  onClick={() => void enviar(m.medico_id, m.medico)} />}
              </div>
            </div>)}
          </Tabla> : <Vacio icono="file-search" titulo={`Sin liquidaciones pagadas en ${anio}`} detalle="Las constancias salen de las liquidaciones de honorarios ya pagadas." />}
      </div>
    </Modal>
  );
}
