import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { MODALIDADES_PACS, MODALIDAD_PACS, SECCIONES_INFORME, type ModalidadPacs, type PlantillaAdminPacs, type TextosInforme } from '@ecovita/shared';
import { Boton, BotonEnlace, Vacio, confirmar, toast } from '@/kit';
import { Skeleton } from '@/components/ui/skeleton';
import { BarraAcciones, Tecla } from '../../comun/BarraAcciones';
import { CabeceraEstudio, Migas } from '../../comun/Bloques';
import { SECCION } from '../../comun/clases';
import { sigla } from '../../comun/piezas';
import { useConsulta } from '@/lib/consulta';
import * as api from '../../api';
import { EditorHoja, type HojaRef } from '../../hoja/EditorHoja';
import { VistaPrevia } from '../../informe/VistaPrevia';
import { Meta, type Candidata, type MetaPl } from './Meta';
import { Versiones } from './Versiones';
import { textoUso } from '../lista';

/**
 * Crear, editar o duplicar una plantilla (el modal del CRM, ahora una página como el informe): datos a la vista y las 4
 * secciones en la misma hoja que el informe (inf-3: títulos fijos y constructor de campos). Barra fija con Vista previa (documento con paciente de ejemplo), Cancelar y
 * Guardar; Ctrl+S guarda y se avisa antes de salir con cambios. Hallazgos e impresión son los textos principales.
 */
const SIN_DATOS = {};
const VACIO: TextosInforme = { tecnica: '', hallazgos: '', conclusion: '', recomendaciones: '' };

export default function PaginaEditorPlantilla() {
  const { pid = 'nueva' } = useParams(), [sp] = useSearchParams(), ir = useNavigate();
  const { datos: op } = useConsulta(api.CLAVE_OPC, api.opciones);
  const { datos: d, error: err, recargar } = useConsulta(api.CLAVE_PLANTILLAS, api.plantillas, { mantener: true });
  const [vuelta, setVuelta] = useState(0);
  const id = Number(pid) || 0, dup = Number(sp.get('dup')) || 0, base = d?.plantillas.find((p) => p.id === (id || dup));
  if (err) return <div className="ck-page"><Vacio error icono="circle-x" titulo="No se pudo abrir la plantilla" detalle={String(err)} /></div>;
  if (!d || !op) return <div className="ck-page ck-apilado" aria-busy="true"><Skeleton className="h-8 w-48" /><Skeleton className="h-32" /><Skeleton className="h-96" /></div>;
  if (id && !base) return <div className="ck-page"><Vacio icono="layout-template" titulo="La plantilla ya no existe"
    extra={<BotonEnlace variante="ghost" icono="arrow-left" href={api.rutas.plantillas}>Volver a Plantillas</BotonEnlace>} /></div>;
  const m0 = (sp.get('modalidad') ?? '').toUpperCase();
  const meta: MetaPl = base ? { nombre: dup ? `${base.nombre} (copia)`.slice(0, 120) : base.nombre, modalidad: base.modalidad as ModalidadPacs, tipo: base.tipo, manual: false,
    clasificacion: base.clasificacion, activa: dup ? true : base.activa, pareja: dup ? 0 : base.pareja ?? 0 }
    : { nombre: sp.get('tipo') ?? '', modalidad: ((MODALIDADES_PACS as readonly string[]).includes(m0) ? m0 : 'ECO') as ModalidadPacs, tipo: sp.get('tipo') ?? '', manual: false, clasificacion: 'normal', activa: true, pareja: 0 };
  const uso = base && !dup ? base : null;
  return <Editor key={`${pid}-${dup}-${vuelta}`} id={id} dup={!!dup} meta0={meta} textos0={base ?? null} tipos={op.tipos} todas={d.plantillas} uso={uso}
    salir={(m) => ir(api.rutas.plantillasDe(m))} alRestaurar={() => void recargar().then(() => setVuelta((v) => v + 1))} />;
}

interface PE { id: number; dup: boolean; meta0: MetaPl; textos0: TextosInforme | null; tipos: Partial<Record<string, string[]>>; todas: PlantillaAdminPacs[];
  uso: PlantillaAdminPacs | null; salir: (m: string) => void; alRestaurar: () => void }
/** inf-3b: plantillas que pueden ser la variante ligada: misma modalidad, la otra clasificación; primero las del mismo tipo. */
const candidatas = (todas: PlantillaAdminPacs[], m: MetaPl, propia: number): Candidata[] => todas
  .filter((p) => p.id !== propia && p.modalidad === m.modalidad && p.clasificacion !== m.clasificacion)
  .sort((a, b) => Number(b.tipo === m.tipo) - Number(a.tipo === m.tipo) || a.nombre.localeCompare(b.nombre, 'es'))
  .map((p) => ({ id: p.id, nombre: p.nombre, tipo: p.tipo }));
function Editor({ id, dup, meta0, textos0, tipos, todas, uso, salir, alRestaurar }: PE) {
  const [m, setM] = useState(meta0), [sucio, setSucio] = useState(dup), [ocupado, setOcupado] = useState(false), [error, setError] = useState(''), [prev, setPrev] = useState(false), [vers, setVers] = useState(false);
  const { datos: frases } = useConsulta(api.CLAVE_FRASES, api.frases);
  const hoja = useRef<HojaRef | null>(null), guardarRef = useRef<() => void>(() => undefined);
  const textos = (): TextosInforme => hoja.current?.textos() ?? textos0 ?? VACIO;
  const set = (o: Partial<MetaPl>) => { setM((x) => ({ ...x, ...o })); setSucio(true); if (o.nombre !== undefined) setError(''); };
  async function guardar() {
    if (!m.nombre.trim()) { setError('El nombre de la plantilla es obligatorio.'); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    const t = textos();
    if (SECCIONES_INFORME.every((s) => !t[s.k])) { toast('warn', 'La plantilla está vacía: escribe al menos una sección.'); return; }
    setOcupado(true);
    try {
      const r = await api.enviar<{ ok: boolean; msg: string; id: number }>('guardar_plantilla', { plantilla_id: dup ? 0 : id, nombre: m.nombre.trim(), modalidad: m.modalidad, tipo_estudio: m.tipo.trim(),
        clasificacion: m.clasificacion, activa: m.activa, pareja_id: m.pareja, tecnica_base: t.tecnica, hallazgos_base: t.hallazgos, conclusion_base: t.conclusion, recomendaciones_base: t.recomendaciones });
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
  const mod = MODALIDAD_PACS[m.modalidad];
  return (
    <div className="ck-page ck-apilado">
      <Migas tramos={[{ t: 'PACS', a: api.rutas.lista, icono: 'monitor' }, { t: 'Plantillas de informe', a: api.rutas.plantillasDe(m.modalidad) }, { t: titulo }]} />
      <CabeceraEstudio icono={mod.ico} sigla={sigla(m.modalidad)} numero={id && !dup ? `Plantilla ${id}` : 'Plantilla nueva'} titulo={titulo}
        datos={<span>{uso && <><b>{textoUso(uso)}</b> · </>}{dup ? 'Se crea una plantilla nueva a partir de la elegida; la original no cambia.' : id ? 'Los cambios se aplican a los informes que se redacten desde ahora; los ya escritos no cambian.' : 'Texto base para redactar informes más rápido.'}</span>} />
      <Meta m={m} set={set} tipos={tipos[m.modalidad] ?? []} error={error} candidatas={candidatas(todas, m, dup ? 0 : id)} />
      <section className={SECCION} aria-label="Texto de la plantilla">
        <p className="m-0 text-sm text-muted-foreground">Escribe el texto base y agrega campos con <b>＋ Campo</b>: al elegir uno se arma (tipo, opciones, unidades, rango). Al redactar el informe se llenan con Tab.</p>
        <EditorHoja ref={hoja} modo="plantilla" etiqueta="Texto de la plantilla" inicial={textos0 ?? VACIO} datos={SIN_DATOS} alCambiar={() => setSucio(true)}
          frases={frases ?? []} modalidad={m.modalidad} />
      </section>
      <BarraAcciones etiqueta="Acciones de la plantilla" estado={{ tono: sucio ? 'warn' : 'muted', txt: sucio ? 'Cambios sin guardar' : 'Sin cambios' }} nota={<><Tecla>Ctrl</Tecla>+<Tecla>S</Tecla> guarda</>}
        celular={[...(id > 0 && !dup ? [{ ico: 'history', txt: 'Versiones', fn: () => setVers(true) }] : []), { ico: 'file-search', txt: 'Vista previa', fn: () => setPrev(true) }, { ico: 'x', txt: 'Cancelar', fn: () => void cancelar() }]}>
        {id > 0 && !dup && <Boton variante="ghost" icono="history" onClick={() => setVers(true)}>Versiones</Boton>}
        <Boton variante="ghost" icono="file-search" onClick={() => setPrev(true)}>Vista previa</Boton>
        <Boton variante="ghost" onClick={() => void cancelar()}>Cancelar</Boton>
        <Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar plantilla</Boton>
      </BarraAcciones>
      {vers && <Versiones id={id} modalidad={m.modalidad} tipo={m.tipo} sucio={sucio} onCerrar={() => setVers(false)} alRestaurar={() => { setSucio(false); setVers(false); alRestaurar(); }} />}
      {prev && <VistaPrevia titulo={m.nombre || 'Plantilla sin nombre'} subtitulo={[m.modalidad, m.tipo || 'Sin tipo de estudio', 'sin guardar'].join(' · ')}
        obtener={() => import('../../pdf/ejemplo').then((x) => x.docPlantilla(textos(), m.modalidad, m.tipo))} onCerrar={() => setPrev(false)} />}
    </div>
  );
}
