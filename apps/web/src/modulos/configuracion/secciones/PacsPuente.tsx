import { useState } from 'react';
import { PUENTE_MIN_FUERA, type DatosPuentes, type PuenteFila } from '@ecovita/shared';
import { Boton, BotonEnlace, Campo, Icono, Modal, confirmar, nf, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { api } from '@/lib/api';
import { invalidar, useConsulta } from '@/lib/consulta';
import { Fila, Tarjeta } from '../empresa/piezas';
import { ModalCodigo } from './PacsPuenteCodigo';

/**
 * pacs-d1 (N2, Carlos 22-dic-2026): Configuración › PACS › Puente. Crea la clave con la que el puente de la clínica
 * (Orthanc) entra a Ecognia, muestra si está en línea y la revoca al instante (si roban el mini PC). La clave se ve
 * una sola vez. Los equipos, la bandeja «Imágenes sin asignar» y la prueba de conexión llegan en pacs-d3.
 */
const URL_PUENTES = '/api/pacs/puente_listar';
const fecha = (f: string | null) => (f ? new Date(f).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' }) : 'nunca');

export function estadoDe(p: PuenteFila): { tono: 'ok' | 'aviso' | 'peligro' | 'neutro'; texto: string } {
  if (p.estado === 'revocado') return { tono: 'neutro', texto: 'Revocada' };
  if (p.vence_el && new Date(`${p.vence_el}T23:59:59`) < new Date()) return { tono: 'peligro', texto: 'Vencida' };
  if (!p.ultima_conexion) return { tono: 'aviso', texto: 'Sin conectar todavía' };
  const min = (Date.now() - new Date(p.ultima_conexion).getTime()) / 60_000;
  return min <= PUENTE_MIN_FUERA ? { tono: 'ok', texto: 'En línea' } : { tono: 'peligro', texto: 'Fuera de línea' };
}

function FilaPuente({ p }: { p: PuenteFila }) {
  const e = estadoDe(p);
  const revocar = async () => {
    const ok = await confirmar({ title: `¿Revocar la clave de «${p.nombre}»?`, text: 'El puente deja de recibir la lista de trabajo y de mandar imágenes al instante. Para volver a conectarlo hay que crear una clave nueva.', confirmButtonText: 'Revocar la clave' });
    if (!ok.isConfirmed) return;
    try { const r = await api<{ msg: string }>('/api/pacs/puente_revocar', { method: 'POST', body: JSON.stringify({ id: p.id }) }); toast('ok', r.msg); invalidar(URL_PUENTES); }
    catch (x) { toast('error', (x as Error).message); }
  };
  return (
    <Fila titulo={<span className="inline-flex flex-wrap items-center gap-2">{p.nombre} <Insignia tono={e.tono} punto>{e.texto}</Insignia></span>}
      desc={<>Último contacto: {fecha(p.ultima_conexion)}{p.vence_el ? ` · vence el ${new Date(`${p.vence_el}T12:00:00`).toLocaleDateString('es-DO')}` : ''}
        {p.cola ? ` · ${nf(p.cola)} en cola` : ''}{p.cola_nube ? ` · ${nf(p.cola_nube)} por subir al visor avanzado` : ''}{p.version ? ` · versión ${p.version}` : ''}
        {p.ultimo_error && <span className="block text-destructive">Último error: {p.ultimo_error}</span>}</>}>
      {p.estado === 'activo' ? <Boton variante="soft" icono="key-round" onClick={() => void revocar()}>Revocar</Boton> : <span />}
    </Fila>
  );
}

function ModalNuevo({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const [nombre, setNombre] = useState('Clínica principal'), [clave, setClave] = useState(''), [ocupado, setOcupado] = useState(false);
  const cerrar = () => { setClave(''); onCerrar(); };
  const crear = async () => {
    setOcupado(true);
    try { const r = await api<{ clave: string; msg: string }>('/api/pacs/puente_crear', { method: 'POST', body: JSON.stringify({ nombre, meses: 12 }) }); setClave(r.clave); toast('ok', r.msg); invalidar(URL_PUENTES); }
    catch (x) { toast('error', (x as Error).message); } finally { setOcupado(false); }
  };
  const copiar = async () => { try { await navigator.clipboard.writeText(clave); toast('ok', 'Clave copiada.'); } catch { toast('warn', 'No se pudo copiar: selecciónala y cópiala a mano.'); } };
  return (
    <Modal abierto={abierto} onCerrar={cerrar} icono="key-round" titulo={clave ? 'Copia la clave del puente' : 'Nueva clave del puente'} tamano="sm"
      pie={clave ? <Boton variante="primary" icono="check" onClick={cerrar}>Ya la copié</Boton>
        : <Boton variante="primary" icono="key-round" ocupado={ocupado} disabled={nombre.trim().length < 3} onClick={() => void crear()}>Crear la clave</Boton>}>
      {clave ? (
        <div className="grid gap-6">
          <div className="grid gap-2"><p className="m-0">Pégala en la configuración del puente. <b>No se vuelve a mostrar</b>: si se pierde, crea otra y revoca esta.</p>
          <code className="block rounded-md border border-border bg-muted p-4 font-mono text-sm break-all select-all">{clave}</code></div>
          <div><Boton variante="soft" icono="copy" onClick={() => void copiar()}>Copiar</Boton></div>
        </div>
      ) : (
        <div className="grid gap-4">
          <Campo etiqueta="Nombre del puente" obligatorio value={nombre} maxLength={60} onChange={(e) => setNombre(e.target.value)} ayuda="Por ejemplo, el lugar donde está el mini PC." />
          <p className="text-sm text-muted-foreground">La clave solo sirve para PACS y vence en 12 meses.</p>
        </div>
      )}
    </Modal>
  );
}

export function PacsPuente() {
  const { datos, error } = useConsulta<DatosPuentes>(URL_PUENTES, () => api<DatosPuentes>(URL_PUENTES), { cadaMs: 60_000 });
  const [nuevo, setNuevo] = useState(false), [codigo, setCodigo] = useState(false);
  return (
    <Tarjeta id="cfgPxPuente" icono="server-cog" tinte="blue" titulo="Puente con los equipos"
      desc="El mini PC de la clínica que recibe las imágenes del ecógrafo y de los demás equipos y las manda solas al estudio del paciente">
      <div className="grid gap-6">
        <div className="grid gap-2">
        {error && <p className="m-0 text-sm text-destructive">No se pudo leer el puente: {error}</p>}
        {datos && !datos.puentes.length && <p className="m-0 text-sm text-muted-foreground">Todavía no hay ningún puente. Al instalar el mini PC, vincúlalo con un código.</p>}
        {datos?.puentes.map((p) => <FilaPuente key={p.id} p={p} />)}
        </div>
        <div className="grid gap-2">
        {datos && <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"><Icono n="inbox" /> <a className="text-primary dark:text-primary-claro underline-offset-4 hover:underline" href="/pacs/sin-asignar">{nf(datos.sin_asignar)} {datos.sin_asignar === 1 ? 'imagen' : 'imágenes'} sin asignar</a> · {nf(datos.equipos)} equipo{datos.equipos === 1 ? '' : 's'} dado{datos.equipos === 1 ? '' : 's'} de alta</p>}
        <div className="flex flex-wrap gap-2"><Boton variante="soft" icono="link" onClick={() => setCodigo(true)}>Vincular con código</Boton>
          <Boton variante="ghost" icono="key-round" onClick={() => setNuevo(true)}>Crear clave a mano</Boton>
          <BotonEnlace variante="ghost" icono="book-open" href="/pacs/guia-puente">Guía paso a paso</BotonEnlace></div>
        </div>
      </div>
      <ModalNuevo abierto={nuevo} onCerrar={() => setNuevo(false)} />
      <ModalCodigo abierto={codigo} onCerrar={() => setCodigo(false)} />
    </Tarjeta>
  );
}
