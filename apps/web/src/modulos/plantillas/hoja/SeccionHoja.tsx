import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { PIEZAS_SISTEMA, avisosContraste, type DatosPlantillasIm, type EstiloPieza as Estilo, type PiezaSistema, type PlantillaDoc, type PlantillaDocFila } from '@ecovita/shared';
import { useSearchParams } from 'react-router-dom';
import { Alternar, Boton, Interruptor, confirmar, toast } from '@/kit';
import { fechaHora } from '@/kit/formato';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import { disenoSucio, marcarDisenoSucio } from '../../certificados/plantillas/diseno/sucio';
import { NOMBRE_PAPEL } from '../reglas/Reglas';
import { CLAVE_DISENOS, claveHoja, guardarHoja, leerDisenos, listarHoja, ponerHojaNueva, publicarHoja } from './api';
import { ESPERA, Previa } from './Previas';
import { TIPOS_HOJA, tiposHoja, type TipoHoja } from './tipos';

/**
 * doc-3 y doc-4a (Carlos, 18 y 19-dic-2026): el diseño de la hoja de cada documento con el motor de bloques. Recetas y
 * órdenes (uno común: cada tipo conserva su color, su símbolo y su título), el informe de PACS y la evaluación médica
 * (encabezado y pie; el cuerpo sigue en su editor). Piezas que se mueven o se quitan, Datos donde se quieran, versiones
 * (borrador → publicada) y «Usar el diseño nuevo» por documento, que nace apagado.
 */
const InicioCollage = lazy(() => import('./InicioCollage').then((m) => ({ default: m.InicioCollage })));
const Paletas = lazy(() => import('./Paletas').then((m) => ({ default: m.Paletas })));
const EstiloPieza = lazy(() => import('@/kit/documento/EstiloPieza').then((m) => ({ default: m.EstiloPieza })));
const EditorDocumento = lazy(() => import('@/kit/documento/EditorDocumento').then((m) => ({ default: m.EditorDocumento })));
type Props = { tipo: TipoHoja; d: DatosPlantillasIm | null; fila: PlantillaDocFila | null; enUso: PlantillaDocFila | null; activoIni: boolean };
const mayus = (x: string) => `${x[0]!.toUpperCase()}${x.slice(1)}`;

function Editor({ tipo, d, fila, enUso, activoIni }: Props) {
  const T = TIPOS_HOJA[tipo];
  const [pl, setPl] = useState<PlantillaDoc>(() => fila?.contenido ?? T.base());
  const [actual, setActual] = useState(fila);
  const [cambios, setCambios] = useState(false);
  const [activo, setActivo] = useState(activoIni);
  useEffect(() => { marcarDisenoSucio(cambios); return () => marcarDisenoSucio(false); }, [cambios]);
  const [ocupado, setOcupado] = useState<'' | 'guardar' | 'publicar' | 'activo'>('');
  const [version, setVersion] = useState(0); // reinicia el editor al volver al diseño de siempre
  const cambiar = (p: PlantillaDoc) => { setPl(p); setCambios(true); };
  // pl-pacs1: la pieza cuyo estilo se edita (se elige en la lista o tocándola en la vista previa)
  const [pieza, setPieza] = useState<PiezaSistema>(T.piezas[0]!);
  /** Tocada en la vista previa: se elige y su panel se trae a la vista (en el celular queda arriba de la vista previa). */
  // Piezas que en la vista previa no tienen títulos: no se ofrece su color ni se mide su contraste
  const [sinTitulos, setSinTitulos] = useState<Partial<Record<PiezaSistema, boolean>>>({});
  const verTitulos = useCallback((hay: boolean) => setSinTitulos((s) => (!s[pieza] === hay ? s : { ...s, [pieza]: !hay })), [pieza]);
  const elegirEnPrevia = useCallback((p: PiezaSistema) => {
    setPieza(p);
    // En columnas (xl) el panel ya está a la vista junto a la vista previa: solo se lleva cuando va apilado
    if (!matchMedia('(min-width: 80rem)').matches) document.getElementById('panel-estilo')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, []);
  const ponerEstilo = (e: Estilo | undefined) => {
    const { [pieza]: _, ...resto } = pl.estilos ?? {};
    const estilos = e ? { ...resto, [pieza]: e } : resto;
    const { estilos: __, ...sin } = pl;
    cambiar(Object.keys(estilos).length ? { ...sin, estilos } : sin);
  };
  // Un doble clic no abre la acción dos veces (la confirmación de contraste se cerraba sola)
  const enCurso = useRef(false);
  const hacer = async (que: typeof ocupado, fn: () => Promise<void>) => {
    if (enCurso.current) return;
    enCurso.current = true; setOcupado(que);
    try { await fn(); } catch (e) { toast('error', (e as Error).message || 'No se pudo completar.'); } finally { enCurso.current = false; setOcupado(''); }
  };
  const guardar = () => hacer('guardar', async () => {
    const malos = avisosContraste(pl.estilos, pl.pagina).filter((m) => m.que === 'letra' || !sinTitulos[m.pieza]);
    if (malos.length && !(await confirmar({ title: 'Hay piezas con poco contraste', icon: 'warning', confirmButtonText: 'Guardar igual',
      html: `${[...new Set(malos.map((m) => `${PIEZAS_SISTEMA[m.pieza]} (${m.que === 'letra' ? 'la letra' : 'los títulos'})`))].join(', ')}: por debajo de 4,5:1 con su fondo. En blanco y negro puede no leerse.` })).isConfirmed) return;
    const r = await guardarHoja({ id: actual?.id, tipo, idioma: 'es', nombre: T.nombre, contenido: pl });
    setActual(r.plantilla); setCambios(false); toast('ok', r.msg);
  });
  const publicar = () => hacer('publicar', async () => {
    if (!actual) return;
    if (!(await confirmar({ title: `¿Publicar la versión ${actual.version}?`, html: `Queda como el diseño en uso de ${T.titulo}. Los documentos ya emitidos no cambian: cada uno guarda el diseño con el que salió.`, confirmButtonText: 'Publicar' })).isConfirmed) return;
    const r = await publicarHoja(actual.id);
    setActual(r.plantilla); toast('ok', r.msg);
  });
  const restaurar = async () => {
    if (!(await confirmar({ title: '¿Volver al diseño de siempre?', html: 'Se cambia lo que hay en el editor por la hoja de siempre. Lo guardado no se toca hasta que pulse «Guardar borrador».', confirmButtonText: 'Volver al diseño de siempre' })).isConfirmed) return;
    cambiar(T.base()); setVersion((v) => v + 1);
  };
  const interruptor = (v: boolean) => hacer('activo', async () => {
    if (v && !(await confirmar({ title: '¿Usar el diseño nuevo?', html: `${mayus(T.nuevos)} saldrán con el diseño publicado. Los ya emitidos no cambian.`, confirmButtonText: 'Usar el diseño nuevo' })).isConfirmed) return;
    const r = await ponerHojaNueva(tipo, v);
    setActivo(r.activo); toast('ok', r.msg);
  });
  const estado = actual ? `${actual.estado === 'publicada' ? 'Publicada' : 'Borrador'} · versión ${actual.version} · guardada ${fechaHora(actual.actualizado_en)}${actual.actualizado_por ? ` por ${actual.actualizado_por}` : ''}` : 'Sin guardar: es la hoja de siempre.';
  const papel = tipo === 'receta' ? `Papel: ${d ? NOMBRE_PAPEL[d.muestraReceta.cfg.formato] : '…'} (se cambia en «Reglas y papel»). Cada tipo conserva su color, su símbolo y su título.` : T.papel;
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <section className="ck-card flex flex-col gap-4 p-6 max-sm:p-4" aria-label="Diseño de la hoja">
        <div className="flex min-w-0 flex-col gap-2">
          <h2 className="m-0 text-base font-semibold">Diseño de la hoja · {T.titulo}</h2>
          <p className="m-0 text-sm text-muted-foreground">{estado}{enUso && enUso.id !== actual?.id ? ` · En uso: versión ${enUso.version}` : ''}{cambios ? ' · Cambios sin guardar' : ''}</p>
          <p className="m-0 text-sm text-muted-foreground">{papel}</p>
        </div>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
          <Interruptor checked={activo} disabled={ocupado === 'activo'} onChange={(e) => void interruptor(e.target.checked)}
            etiqueta={<span className="flex flex-col"><b>Usar el diseño nuevo</b><small className="text-muted-foreground">En {T.nuevos}</small></span>} />
          <div className="flex flex-wrap gap-2 lg:ml-auto">
            <Boton variante="ghost" icono="rotate-ccw" onClick={() => void restaurar()}>Diseño de siempre</Boton>
            {actual && actual.estado === 'borrador' && !cambios && <Boton variante="soft" icono="check" ocupado={ocupado === 'publicar'} onClick={() => void publicar()}>Publicar</Boton>}
            <Boton variante="primary" icono="save" ocupado={ocupado === 'guardar'} disabled={!cambios && !!actual} onClick={() => void guardar()}>Guardar borrador</Boton>
          </div>
        </div>
      </section>
      <div className="grid min-w-0 gap-6 xl:grid-cols-2 xl:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          <section className="ck-card flex min-w-0 flex-col gap-4 p-6 max-sm:p-4" aria-label="Editor del diseño">
            <Suspense fallback={ESPERA}><EditorDocumento key={version} valor={pl} onCambio={cambiar} piezas={T.piezas} /></Suspense>
          </section>
          {tipo === 'imagenes_pacs' && (
            <section className="ck-card flex min-w-0 flex-col gap-4 p-6 max-sm:p-4" aria-labelledby="inicio-collage">
              <h3 id="inicio-collage" className="m-0 text-sm font-semibold">Collages nuevos</h3>
              <Suspense fallback={ESPERA}><InicioCollage valor={pl.collage} onCambio={(collage) => cambiar({ ...pl, collage })} /></Suspense>
            </section>
          )}
          <section id="panel-estilo" className="ck-card flex min-w-0 scroll-mt-24 flex-col gap-4 p-6 max-sm:p-4" aria-labelledby="estilo-pieza">
            <h3 id="estilo-pieza" className="m-0 text-sm font-semibold">Estilo de la pieza</h3>
            <Suspense fallback={ESPERA}>
              <EstiloPieza piezas={T.piezas} pieza={pieza} onPieza={setPieza} estilo={pl.estilos?.[pieza]} onCambio={ponerEstilo} titulos={!sinTitulos[pieza]} hoja={pl.pagina}
                extra={<Paletas pieza={pieza} piezas={T.piezas} estilos={pl.estilos} onEstilo={ponerEstilo} onTodos={() => cambiar({ ...pl, estilos: undefined })} />} />
            </Suspense>
          </section>
        </div>
        <section className="ck-card flex min-w-0 flex-col gap-4 p-6 max-sm:p-4" aria-label="Vista previa">
          <div className="flex flex-col gap-2">
            <h3 className="m-0 text-sm font-semibold">Vista previa</h3>
            <p className="m-0 text-sm text-muted-foreground">{T.previa} Si no cabe, sigue en otra hoja.</p>
          </div>
          <Previa tipo={tipo} pl={pl} d={d} pieza={pieza} onPieza={elegirEnPrevia} onTitulos={verTitulos} />
        </section>
      </div>
    </div>
  );
}

function Tipo({ tipo, d, activos }: { tipo: TipoHoja; d: DatosPlantillasIm | null; activos: Partial<Record<TipoHoja, boolean>> }) {
  const lista = useConsulta(claveHoja(tipo), listarHoja(tipo), { mantener: true });
  if (lista.error && !lista.datos) return <p className="text-sm text-destructive" role="alert">No se pudo cargar el diseño: {String(lista.error)}</p>;
  if (!lista.datos) return ESPERA;
  const filas = lista.datos.rows.filter((r) => r.idioma === 'es');
  return <Editor tipo={tipo} d={d} fila={filas[0] ?? null} enUso={filas.find((f) => f.estado === 'publicada') ?? null} activoIni={!!activos[tipo]} />;
}

export function SeccionHoja({ d }: { d: DatosPlantillasIm | null }) {
  const { puede } = useAuth();
  const tipos = tiposHoja(puede);
  const [sp, setSp] = useSearchParams();
  const tipo = tipos.find((t) => t === sp.get('doc')) ?? tipos[0]!;
  const act = useConsulta(CLAVE_DISENOS, leerDisenos, { mantener: true });
  const elegir = async (v: string) => {
    if (disenoSucio() && !(await confirmar({ title: 'El diseño tiene cambios sin guardar', html: 'Si cambias de documento se pierden. Guárdalos antes con «Guardar borrador».', confirmButtonText: 'Cambiar y descartar' })).isConfirmed) return;
    setSp((s) => { s.set('doc', v); return s; }, { replace: true });
  };
  return (
    <div className="flex min-w-0 flex-col gap-6">
      {tipos.length > 1 && <Alternar className="self-start" etiqueta="Documento" valor={tipo} onCambiar={(v) => void elegir(v)} opciones={tipos.map((t) => ({ valor: t, etiqueta: TIPOS_HOJA[t].etiqueta }))} />}
      {act.datos ? <Tipo key={tipo} tipo={tipo} d={d} activos={act.datos} /> : act.error ? <p className="text-sm text-destructive" role="alert">No se pudo cargar: {String(act.error)}</p> : ESPERA}
    </div>
  );
}
