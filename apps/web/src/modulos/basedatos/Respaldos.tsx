import { useState } from 'react';
import type { EstadoRespaldos, Respaldo } from '@ecovita/shared';
import { BarraHerramientas, Boton, Celda, CeldaAcciones, CeldaTitulo, EstadoCarga, Fila, Lista, Tabla, Tarjeta, fechaHora, nf, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import { api, descargarArchivo } from '@/lib/api';
import { invalidar, useConsulta } from '@/lib/consulta';
import { ModalClave } from './ModalClave';
import { Titulo } from './Titulo';

/**
 * Respaldos de la base (res-1, docs/plan-respaldos.md): sin clave de recuperación no se hace ninguno, así que la pantalla
 * empieza por ahí. Restaurar no tiene botón a propósito: va con docs/restaurar-respaldo.md y en una base vacía.
 */
export const URL_RESPALDOS = '/api/respaldos/estado';
const peso = (b: number | null) => (b == null ? '—' : b < 1048576 ? `${nf(Math.max(1, Math.round(b / 1024)))} KB` : `${nf(b / 1048576, 1)} MB`);

function EstadoFila({ r }: { r: Respaldo }) {
  if (r.estado === 'en_curso') return <Insignia tono="info" punto>En curso</Insignia>;
  if (r.estado === 'error') return <span className="grid justify-items-start gap-1"><Insignia tono="peligro" punto>Falló</Insignia><span className="text-sm text-muted-foreground">{r.error}</span></span>;
  return r.hayArchivo ? <Insignia tono="ok" punto>Listo</Insignia> : <Insignia tono="aviso" punto>Falta el archivo</Insignia>;
}

export function Respaldos() {
  const [corriendo, setCorriendo] = useState(false);
  const q = useConsulta<EstadoRespaldos>(URL_RESPALDOS, () => api<EstadoRespaldos>(URL_RESPALDOS), { cadaMs: corriendo ? 3000 : 60_000 });
  const [modal, setModal] = useState(false), [ocupado, setOcupado] = useState<number | 'crear' | null>(null);
  const d = q.datos, enCurso = !!d?.lista.some((r) => r.estado === 'en_curso');
  if (enCurso !== corriendo) setCorriendo(enCurso); // mientras corre se consulta cada 3 s

  const hacer = async (que: number | 'crear', fn: () => Promise<unknown>) => {
    setOcupado(que);
    try { await fn(); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(null); }
  };
  const crear = () => hacer('crear', async () => {
    await api('/api/respaldos/crear', { method: 'POST' });
    toast('ok', 'Respaldo en curso. Puedes seguir trabajando.');
    invalidar(URL_RESPALDOS);
  });
  const bajar = (r: Respaldo) => hacer(r.id, () => descargarArchivo(`/api/respaldos/descargar?id=${r.id}`, `ecognia-respaldo-${r.id}.eco`));

  return (
    <Tarjeta aria-label="Respaldos">
      <Titulo icono="shield-check" titulo="Respaldos" sub="Una copia cifrada de toda la base cada madrugada. Se guardan 7 diarios, 4 semanales y 12 mensuales." />
      <EstadoCarga q={{ ...q, error: d ? null : q.error }} titulo="No se pudieron leer los respaldos">
        {d && !d.clave && (
          <Aviso tono="aviso" titulo="Todavía no se está respaldando la base" accion={<Boton variante="primary" icono="key-round" onClick={() => setModal(true)}>Crear la clave</Boton>}>
            Primero crea la clave de recuperación. Es la única forma de abrir un respaldo y se guarda fuera de Ecognia.
          </Aviso>
        )}
        {d?.clave && <>
          {d.atrasado && !enCurso && <Aviso tono="peligro" titulo="El respaldo no está al día">
            {d.ultimo ? `El último completo es del ${fechaHora(d.ultimo)}.` : 'Todavía no hay ninguno completo.'} Crea uno ahora y revisa el motivo en la lista.</Aviso>}
          <Aviso tono="info">Incluye todos los datos de la base. No incluye las imágenes, los PDF ni los demás archivos subidos.</Aviso>
          <Lista etiqueta="Respaldos hechos">
            <BarraHerramientas>
              <Boton variante="primary" icono="save" ocupado={ocupado === 'crear' || enCurso} disabled={!!ocupado || enCurso} onClick={() => void crear()}>{enCurso ? 'Respaldando…' : 'Crear respaldo ahora'}</Boton>
              <Boton icono="key-round" onClick={() => setModal(true)}>Cambiar la clave</Boton>
              <span className="text-sm text-muted-foreground">Clave actual: <b className="font-mono">{d.clave.huella}</b></span>
            </BarraHerramientas>
            {d.lista.length ? (
              <Tabla etiqueta="Respaldos hechos" cols="minmax(10rem,1.4fr) minmax(8rem,1.4fr) minmax(5rem,.7fr) minmax(5rem,.7fr) minmax(6rem,.8fr) 9rem"
                cabeceras={['Fecha', 'Estado', { texto: 'Tamaño', num: true }, { texto: 'Filas', num: true }, 'Clave']}>
                {d.lista.map((r) => (
                  <Fila key={r.id}>
                    <CeldaTitulo><b>{fechaHora(r.creado_en)}</b><span className="block text-sm text-muted-foreground">{r.tipo === 'auto' ? 'Automático' : 'Hecho a mano'}</span></CeldaTitulo>
                    <Celda etiqueta="Estado"><EstadoFila r={r} /></Celda>
                    <Celda etiqueta="Tamaño" num>{peso(r.bytes)}</Celda>
                    <Celda etiqueta="Filas" num>{r.filas == null ? '—' : nf(r.filas)}</Celda>
                    <Celda etiqueta="Clave"><span className="font-mono text-sm">{r.huella}</span></Celda>
                    <CeldaAcciones>{r.estado === 'listo' && r.hayArchivo && <Boton tamano="sm" icono="download" ocupado={ocupado === r.id} disabled={!!ocupado} onClick={() => void bajar(r)}>Descargar</Boton>}</CeldaAcciones>
                  </Fila>
                ))}
              </Tabla>
            ) : <p className="m-0 p-4 text-sm text-muted-foreground">Todavía no hay respaldos. El primero sale solo esta madrugada, o créalo ahora.</p>}
          </Lista>
        </>}
      </EstadoCarga>
      <ModalClave abierto={modal} hayClave={!!d?.clave} onCerrar={() => setModal(false)} />
    </Tarjeta>
  );
}
