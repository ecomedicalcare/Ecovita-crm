import { useDeferredValue, useState } from 'react';
import { NOMBRE_CHAT, nombrarCanales, type CandidataChat, type DetalleConversacion, type HiloUnido } from '@ecovita/shared';
import { Boton, Campo, Cargando, Modal, confirmar, toast } from '@/kit';
import { SeccionPanel } from '@/components/ecognia/Bloques';
import { Vacio } from '@/components/ecognia/Vacio';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { cuando } from './fechas';
import { nombreDe } from './FilaChat';

/** Elegir la otra conversación de la misma persona. Primero salen las que llevan el mismo nombre. */
function Unir({ d, onCerrar }: { d: DetalleConversacion; onCerrar: () => void }) {
  const [texto, setTexto] = useState(''), q = useDeferredValue(texto.trim()), clave = api.claveCandidatas(d.id, q), [ocupado, setOcupado] = useState(0);
  const { datos: l, error, recargar } = useConsulta(clave, () => api.candidatas(clave), { mantener: true });
  const unir = async (h: CandidataChat) => {
    const quien = nombreDe(h);
    if (!(await confirmar({ title: '¿Es la misma persona?', text: `Se verán juntos los mensajes, las citas y los avisos de ${nombreDe(d)} (${NOMBRE_CHAT[d.canal]}) y de ${quien} (${nombrarCanales([h.canal, ...h.con])}).${h.con.length ? ' Ya estaban unidas y entran juntas.' : ''} Compruébalo antes: el nombre de una cuenta lo pone cada quien.`, confirmButtonText: 'Sí, unir' })).isConfirmed) return;
    setOcupado(h.id);
    try { toast('ok', await api.enviar('unir', { id: d.id, con: h.id })); onCerrar(); } catch (e) { toast('error', (e as Error).message); setOcupado(0); }
  };
  return (
    <Modal abierto sinAvisoCambios onCerrar={onCerrar} tamano="sm" titulo="Unir canales" subtitulo="Con otra conversación de la misma persona" icono="link">
      <div className="flex flex-col gap-6">
        <Campo etiqueta="Buscar por nombre o teléfono" type="search" value={texto} onChange={(e) => setTexto(e.target.value)} />
        {!l ? (error ? <Vacio caso="error" titulo="No se pudo buscar" detalle={error} onReintentar={() => void recargar()} /> : <Cargando />)
          : l.length ? <section className="flex flex-col gap-2" aria-live="polite">
            <h3 className="m-0 text-sm font-semibold">{q ? 'Encontradas' : 'Con el mismo nombre'}</h3>
            <ul className="m-0 flex list-none flex-col divide-y divide-border p-0">
              {l.map((h) => (
                <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-4 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1 basis-40"><p className="m-0 text-sm font-semibold break-words">{nombreDe(h)}</p><p className="m-0 text-sm text-muted-foreground">{[nombrarCanales([h.canal, ...h.con]), h.nombre && h.telefono, cuando(h.en)].filter(Boolean).join(' · ')}</p></div>
                  <Boton tamano="sm" aria-label={`Unir con ${nombreDe(h)}, ${NOMBRE_CHAT[h.canal]}`} className="pointer-coarse:min-h-12" ocupado={ocupado === h.id} disabled={!!ocupado} onClick={() => void unir(h)}>Unir</Boton>
                </li>
              ))}
            </ul>
          </section>
            : <Vacio icono="search" titulo={q ? 'Ninguna por otro canal' : 'Ninguna con el mismo nombre'} detalle={q ? 'Prueba con otro nombre o con el teléfono.' : 'Búscala por nombre o por teléfono.'} />}
      </div>
    </Modal>
  );
}

/** Ronda 3 de Comunicación · Las otras conversaciones de la misma persona. */
export function Hilos({ d }: { d: DetalleConversacion }) {
  const [unir, setUnir] = useState(false), [ocupado, setOcupado] = useState(0);
  const separar = async (h: HiloUnido) => {
    if (!(await confirmar({ title: '¿Separar esta conversación?', text: `La de ${NOMBRE_CHAT[h.canal]} vuelve a verse aparte. No se borra ningún mensaje.`, confirmButtonText: 'Separar' })).isConfirmed) return;
    setOcupado(h.id);
    try { toast('ok', await api.enviar('separar', { id: h.id })); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(0); }
  };
  return (
    <SeccionPanel titulo="Sus otros canales" icono="link">
      {d.unidas.length ? <ul className="m-0 flex list-none flex-col gap-2 p-0">{d.unidas.map((h) => (
        <li key={h.id} className="flex flex-wrap items-center justify-between gap-2">
          <span className="min-w-0 flex-1 basis-32 text-sm break-words">{NOMBRE_CHAT[h.canal]}<span className="block text-muted-foreground">{nombreDe(h)}</span></span>
          <Boton tamano="sm" variante="ghost" aria-label={`Separar la de ${NOMBRE_CHAT[h.canal]}`} className="pointer-coarse:min-h-12" ocupado={ocupado === h.id} onClick={() => void separar(h)}>Separar</Boton>
        </li>))}</ul>
        : <p className="m-0 text-sm text-muted-foreground">Si también escribió por otro canal, une las dos para leerlas juntas.</p>}
      {d.unidas.length < 2 && <Boton tamano="sm" icono="link" className="self-start justify-self-start pointer-coarse:min-h-12" onClick={() => setUnir(true)}>Unir conversación</Boton>}
      {unir && <Unir d={d} onCerrar={() => setUnir(false)} />}
    </SeccionPanel>
  );
}
