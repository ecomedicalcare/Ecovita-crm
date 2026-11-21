import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { MODALIDADES_PACS, SECCIONES_INFORME, type ModalidadPacs, type SeccionInforme, type TextosInforme } from '@ecovita/shared';
import { Boton, Icono, confirmar, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from '../../api';
import { EditorPacs, type EditorPacsRef } from '../../editor/EditorPacs';
import { VistaPrevia } from '../../informe/VistaPrevia';
import { Meta, type MetaPl } from './Meta';
import '../../pacs.css';
import '../../pacs-pulso.css';
import '../../estudio/estudio.css';
import '../../informe/informe.css';
import '../plantillas.css';

/**
 * Crear, editar o duplicar una plantilla (el modal del CRM, ahora una página como el informe): datos a la vista y las 4
 * secciones en el mismo editor tipo hoja. Barra fija con Vista previa (documento con paciente de ejemplo), Cancelar y
 * Guardar; Ctrl+S guarda y se avisa antes de salir con cambios. Hallazgos e impresión son los textos principales.
 */
const PH: Record<SeccionInforme, string> = { tecnica: 'Técnica base…', hallazgos: 'Hallazgos base…', conclusion: 'Impresión diagnóstica base…', recomendaciones: 'Recomendaciones base (opcional)…' };

export default function PaginaEditorPlantilla() {
  const { pid = 'nueva' } = useParams(), [sp] = useSearchParams(), ir = useNavigate();
  const { datos: op } = useConsulta(api.CLAVE_OPC, api.opciones);
  const { datos: d, error: err } = useConsulta(api.CLAVE_PLANTILLAS, api.plantillas, { mantener: true });
  const id = Number(pid) || 0, dup = Number(sp.get('dup')) || 0, base = d?.plantillas.find((p) => p.id === (id || dup));
  if (err) return <div className="ck-page"><div className="ck-empty ck-empty--err"><div className="ck-empty__t">No se pudo abrir la plantilla</div><div className="ck-empty__s">{String(err)}</div></div></div>;
  if (!d || !op) return <div className="ck-page"><div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div></div>;
  if (id && !base) return <div className="ck-page"><div className="ck-empty"><div className="ck-empty__t">La plantilla ya no existe</div><Link className="ck-btn ck-btn--ghost" to={api.rutas.plantillas}>Volver a Plantillas</Link></div></div>;
  const m0 = (sp.get('modalidad') ?? '').toUpperCase();
  const meta: MetaPl = base ? { nombre: dup ? `${base.nombre} (copia)`.slice(0, 120) : base.nombre, modalidad: base.modalidad as ModalidadPacs, tipo: base.tipo, manual: false,
    clasificacion: base.clasificacion, activa: dup ? true : base.activa }
    : { nombre: sp.get('tipo') ?? '', modalidad: ((MODALIDADES_PACS as readonly string[]).includes(m0) ? m0 : 'ECO') as ModalidadPacs, tipo: sp.get('tipo') ?? '', manual: false, clasificacion: 'normal', activa: true };
  return <Editor key={`${pid}-${dup}`} id={id} dup={!!dup} meta0={meta} textos0={base ?? null} tipos={op.tipos} salir={(m) => ir(api.rutas.plantillasDe(m))} />;
}

function Editor({ id, dup, meta0, textos0, tipos, salir }: { id: number; dup: boolean; meta0: MetaPl; textos0: TextosInforme | null; tipos: Partial<Record<string, string[]>>; salir: (m: string) => void }) {
  const [m, setM] = useState(meta0), [sucio, setSucio] = useState(dup), [ocupado, setOcupado] = useState(false), [error, setError] = useState(''), [prev, setPrev] = useState(false);
  const ed = useRef<Partial<Record<SeccionInforme, EditorPacsRef | null>>>({}), guardarRef = useRef<() => void>(() => undefined);
  const textos = (): TextosInforme => Object.fromEntries(SECCIONES_INFORME.map((s) => [s.k, ed.current[s.k]?.html() ?? ''])) as TextosInforme;
  const set = (o: Partial<MetaPl>) => { setM((x) => ({ ...x, ...o })); setSucio(true); if (o.nombre !== undefined) setError(''); };
  async function guardar() {
    if (!m.nombre.trim()) { setError('El nombre de la plantilla es obligatorio.'); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    const t = textos();
    if (SECCIONES_INFORME.every((s) => !t[s.k])) { toast('warn', 'La plantilla está vacía: escribe al menos una sección.'); return; }
    setOcupado(true);
    try {
      const r = await api.enviar<{ ok: boolean; msg: string; id: number }>('guardar_plantilla', { plantilla_id: dup ? 0 : id, nombre: m.nombre.trim(), modalidad: m.modalidad, tipo_estudio: m.tipo.trim(),
        clasificacion: m.clasificacion, activa: m.activa, tecnica_base: t.tecnica, hallazgos_base: t.hallazgos, conclusion_base: t.conclusion, recomendaciones_base: t.recomendaciones });
      toast('ok', r.msg); setSucio(false); salir(m.modalidad);
    } catch (e) { toast('error', e instanceof Error ? e.message : String(e)); } finally { setOcupado(false); }
  }
  guardarRef.current = () => void guardar();
  const cancelar = async () => { if (!sucio || (await confirmar({ title: '¿Salir sin guardar?', text: 'Los cambios de esta plantilla se perderán.', confirmButtonText: 'Salir sin guardar' })).isConfirmed) { setSucio(false); salir(m.modalidad); } };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); guardarRef.current(); } };
    const fuera = (e: BeforeUnloadEvent) => { if (sucio) { e.preventDefault(); e.returnValue = ''; } };
    document.addEventListener('keydown', k); window.addEventListener('beforeunload', fuera);
    return () => { document.removeEventListener('keydown', k); window.removeEventListener('beforeunload', fuera); };
  }, [sucio]);
  const titulo = !id && !dup ? 'Nueva plantilla' : dup ? 'Duplicar plantilla' : 'Editar plantilla';
  return (
    <div className="ck-page ck-apilado px-page px-infpage pxp-edpage" style={{ ['--ck-acc' as string]: '#0891b2', ['--ck-acc2' as string]: '#67e8f9' }}>
      <nav className="px-crumb" aria-label="Ruta"><Link to={api.rutas.lista}><Icono n="monitor" /> PACS</Link><Icono n="chevron-right" /><Link to={api.rutas.plantillasDe(m.modalidad)}>Plantillas de informe</Link>
        <Icono n="chevron-right" /><span>{titulo}</span></nav>
      <header className="ck-header"><div><h1 className="ck-title"><span className="ck-title__ico"><Icono n={!id && !dup ? 'file-plus-2' : dup ? 'copy' : 'pencil'} /></span> {titulo}</h1>
        <p className="ck-sub">{dup ? 'Se crea una plantilla nueva a partir de la elegida; la original no cambia.' : id ? 'Los cambios se aplican a los informes que se redacten desde ahora; los ya escritos no cambian.' : 'Texto base para redactar informes más rápido.'}</p></div></header>
      <Meta m={m} set={set} tipos={tipos[m.modalidad] ?? []} error={error} />
      {SECCIONES_INFORME.map((s, n) => (
        <section key={s.k} className="ck-card px-sec px-qsec">
          <h2 className="px-sec__t"><span className="px-num">{n + 1}</span> {s.t} base {s.k === 'recomendaciones' && <span className="ck-muted px-opt">opcional</span>}</h2>
          <EditorPacs ref={(r) => { ed.current[s.k] = r; }} inicial={textos0?.[s.k] ?? ''} etiqueta={`${s.t} base`} alCambiar={() => setSucio(true)} placeholder={PH[s.k]}
            alto={s.k === 'hallazgos' ? 'lg' : s.k === 'conclusion' ? 'md' : 'sm'} />
        </section>
      ))}
      <div className="px-bar" role="region" aria-label="Acciones de la plantilla">
        <div className="px-bar__info" aria-live="polite"><span className={`px-bar__dot is-${sucio ? 'warn' : 'idle'}`} aria-hidden="true" /><span>{sucio ? 'Cambios sin guardar' : 'Sin cambios'}</span>
          <span className="px-bar__kbd"><kbd>Ctrl</kbd>+<kbd>S</kbd> guarda</span></div>
        <div className="px-bar__acts">
          <Boton variante="ghost" icono="file-search" onClick={() => setPrev(true)}>Vista previa</Boton>
          <Boton variante="ghost" onClick={() => void cancelar()}>Cancelar</Boton>
          <Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar plantilla</Boton>
        </div>
      </div>
      {prev && <VistaPrevia titulo={m.nombre || 'Plantilla sin nombre'} subtitulo={[m.modalidad, m.tipo || 'Sin tipo de estudio', 'sin guardar'].join(' · ')}
        obtener={() => import('../../pdf/ejemplo').then((x) => x.docPlantilla(textos(), m.modalidad, m.tipo))} onCerrar={() => setPrev(false)} />}
    </div>
  );
}
