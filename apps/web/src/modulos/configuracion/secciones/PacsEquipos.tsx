import { useState } from 'react';
import { AE_TITLE_RE, MODALIDADES_PACS, MODALIDAD_PACS, type AeSinAlta, type DatosEquipos, type EquipoPacs } from '@ecovita/shared';
import { Boton, BotonIcono, Campo, Interruptor, Modal, Seleccion, abrirMenu, confirmar, nf, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { api } from '@/lib/api';
import { invalidar, useConsulta } from '@/lib/consulta';
import { Fila, Tarjeta } from '../empresa/piezas';

/**
 * pacs-d2 (Carlos 22-dic-2026: «una configuración para que cualquier equipo pueda conectarse»). Alta de los equipos de
 * imágenes de cualquier marca: nombre, modalidad y AE Title. En el equipo se configura siempre lo mismo (IP del mini PC,
 * puerto 4242, AE ECOGNIA); aquí se le dice a Ecognia que confíe en él. Los AE Title que ya mandaron imágenes sin
 * estar dados de alta salen arriba para darlos de alta de un toque.
 */
const URL_EQ = '/api/pacs/equipos_listar';
type Borrador = { id?: number; nombre: string; modalidad: string; ae_title: string; ip: string; con_lista: boolean; activo: boolean };
const VACIO: Borrador = { nombre: '', modalidad: 'ECO', ae_title: '', ip: '', con_lista: true, activo: true };
const fecha = (f: string | null) => (f ? new Date(f).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' }) : 'todavía ninguna');
const MOD_DICOM: Record<string, string> = { US: 'ECO', DX: 'RX', CR: 'RX', CT: 'TAC', MR: 'RMN' };

function ModalEquipo({ b, onCerrar }: { b: Borrador | null; onCerrar: () => void }) {
  const [f, setF] = useState<Borrador>(b ?? VACIO), [ocupado, setOcupado] = useState(false);
  const poner = <K extends keyof Borrador>(k: K, v: Borrador[K]) => setF((x) => ({ ...x, [k]: v }));
  const aeOk = AE_TITLE_RE.test(f.ae_title.trim());
  const guardar = async () => {
    setOcupado(true);
    try { const r = await api<{ msg: string }>('/api/pacs/equipo_guardar', { method: 'POST', body: JSON.stringify(f) }); toast('ok', r.msg); invalidar(URL_EQ); invalidar('/api/pacs/puente_listar'); onCerrar(); }
    catch (x) { toast('error', (x as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={!!b} onCerrar={onCerrar} icono="scan-line" titulo={f.id ? 'Cambiar el equipo' : 'Dar de alta un equipo'} tamano="sm"
      pie={<Boton variante="primary" icono="check" ocupado={ocupado} disabled={f.nombre.trim().length < 2 || !aeOk} onClick={() => void guardar()}>Guardar</Boton>}>
      <div className="grid gap-4">
        <Campo etiqueta="Nombre" obligatorio value={f.nombre} maxLength={80} onChange={(e) => poner('nombre', e.target.value)} ayuda="Por ejemplo «Ecógrafo SonoScape E2»." />
        <Seleccion etiqueta="Modalidad" obligatorio valor={f.modalidad} onCambiar={(v) => poner('modalidad', v)}
          opciones={MODALIDADES_PACS.map((m) => ({ valor: m, etiqueta: MODALIDAD_PACS[m].l }))} />
        <Campo etiqueta="AE Title del equipo" obligatorio value={f.ae_title} maxLength={16} onChange={(e) => poner('ae_title', e.target.value.toUpperCase())}
          error={f.ae_title && !aeOk ? 'De 1 a 16 letras, números, espacios, puntos o guiones.' : undefined}
          ayuda="El nombre DICOM con que el equipo se presenta. Está en su menú de red o DICOM («Local AE» o «Station AE»)." />
        <Campo etiqueta="IP del equipo" value={f.ip} maxLength={45} inputMode="decimal" onChange={(e) => poner('ip', e.target.value.trim())} ayuda="Opcional, para encontrarlo en la red." />
        <Interruptor etiqueta="Usa la lista de trabajo (Worklist)" checked={f.con_lista} onChange={(e) => poner('con_lista', e.target.checked)} />
        <Interruptor etiqueta="Activo (sus imágenes entran solas al estudio)" checked={f.activo} onChange={(e) => poner('activo', e.target.checked)} />
      </div>
    </Modal>
  );
}

function FilaEquipo({ e, editar }: { e: EquipoPacs; editar: () => void }) {
  const quitar = async () => {
    const ok = await confirmar({ title: `¿Quitar «${e.nombre}»?`, text: 'Las imágenes que ya mandó se quedan. Las nuevas irán a «Imágenes sin asignar» hasta que lo vuelvas a dar de alta.', confirmButtonText: 'Quitar el equipo' });
    if (!ok.isConfirmed) return;
    try { const r = await api<{ msg: string }>('/api/pacs/equipo_borrar', { method: 'POST', body: JSON.stringify({ id: e.id }) }); toast('ok', r.msg); invalidar(URL_EQ); invalidar('/api/pacs/puente_listar'); }
    catch (x) { toast('error', (x as Error).message); }
  };
  return (
    <Fila titulo={<span className="inline-flex flex-wrap items-center gap-2">{e.nombre} {!e.activo && <Insignia tono="neutro">Inactivo</Insignia>}</span>}
      desc={<>{MODALIDAD_PACS[e.modalidad as keyof typeof MODALIDAD_PACS]?.l ?? e.modalidad} · AE <b className="font-mono">{e.ae_title}</b>{e.ip ? ` · ${e.ip}` : ''}
        {e.con_lista ? ' · con lista de trabajo' : ''} · última imagen: {fecha(e.ultima_imagen)}</>}>
      <BotonIcono icono="ellipsis-vertical" etiqueta={`Acciones de ${e.nombre}`} onClick={(x) => abrirMenu(x.currentTarget, [
        { ico: 'pencil', txt: 'Cambiar', fn: editar },
        { ico: 'trash-2', txt: 'Quitar', fn: () => void quitar() },
      ])} />
    </Fila>
  );
}

function FilaSinAlta({ s, alta }: { s: AeSinAlta; alta: () => void }) {
  return (
    <Fila titulo={<span className="inline-flex flex-wrap items-center gap-2"><span className="font-mono">{s.ae_title}</span> <Insignia tono="aviso" punto>Sin dar de alta</Insignia></span>}
      desc={`${nf(s.imagenes)} ${s.imagenes === 1 ? 'imagen espera' : 'imágenes esperan'} en la bandeja · la última el ${fecha(s.ultima)}`}>
      <Boton variante="soft" icono="plus" onClick={alta}>Dar de alta</Boton>
    </Fila>
  );
}

export function PacsEquipos() {
  const { datos, error } = useConsulta<DatosEquipos>(URL_EQ, () => api<DatosEquipos>(URL_EQ), { cadaMs: 60_000 });
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const deSinAlta = (s: AeSinAlta): Borrador => ({ ...VACIO, ae_title: s.ae_title, modalidad: MOD_DICOM[s.modalidad ?? ''] ?? 'OTR', nombre: `Equipo ${s.ae_title}` });
  return (
    <Tarjeta id="cfgPxEquipos" icono="scan-line" tinte="blue" titulo="Equipos de imágenes"
      desc="Cualquier equipo que hable DICOM. En el equipo: IP del mini PC, puerto 4242 y AE Title ECOGNIA para Storage y Worklist">
      <div className="grid gap-6">
        {!!datos?.sin_alta.length && <div className="grid gap-2">{datos.sin_alta.map((s) => <FilaSinAlta key={s.ae_title} s={s} alta={() => setBorrador(deSinAlta(s))} />)}</div>}
        <div className="grid gap-2">
          {error && <p className="m-0 text-sm text-destructive">No se pudieron leer los equipos: {error}</p>}
          {datos && !datos.equipos.length && <p className="m-0 text-sm text-muted-foreground">Todavía no hay equipos. Da de alta el ecógrafo con el AE Title de su menú DICOM.</p>}
          {datos?.equipos.map((e) => <FilaEquipo key={e.id} e={e} editar={() => setBorrador({ ...e, ip: e.ip ?? '' })} />)}
        </div>
        <div><Boton variante="soft" icono="plus" onClick={() => setBorrador({ ...VACIO })}>Dar de alta un equipo</Boton></div>
      </div>
      {borrador && <ModalEquipo key={borrador.id ?? borrador.ae_title} b={borrador} onCerrar={() => setBorrador(null)} />}
    </Tarjeta>
  );
}
