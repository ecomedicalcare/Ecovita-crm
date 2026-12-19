import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import type { DatosPlantillasIm, PlantillaDoc, PlantillaDocFila } from '@ecovita/shared';
import { Boton, Interruptor, confirmar, toast } from '@/kit';
import { fechaHora } from '@/kit/formato';
import { useConsulta } from '@/lib/consulta';
import { incrustar } from '../../docmed/pdf/bytes';
import { PIEZAS_RECETA, alPapel, disenoReceta, marcas, opcionesReceta } from '../../docmed/diseno/receta';
import { marcarDisenoSucio } from '../../certificados/plantillas/diseno/sucio';
import { NOMBRE_PAPEL } from '../reglas/Reglas';
import { CLAVE_HOJA, guardarHoja, listarHoja, ponerHojaNueva, publicarHoja } from './api';

/**
 * doc-3 (Carlos, 18-dic-2026): el diseño de la hoja de recetas, órdenes, referimientos e indicaciones con el motor de
 * bloques. Uno común para todos los tipos: cada tipo conserva su color, su símbolo y su título. Encabezado, cuerpo y pie
 * con sus piezas (membrete del médico, paciente, lo indicado, vigencia, firmas y sellos, QR, banda) que se mueven o se
 * quitan, y los Datos (como la vigencia) donde se quieran. El papel lo manda «Reglas y papel».
 */
const EditorDocumento = lazy(() => import('@/kit/documento/EditorDocumento').then((m) => ({ default: m.EditorDocumento })));
const VistaPrevia = lazy(() => import('@/kit/documento/VistaPrevia').then((m) => ({ default: m.VistaPrevia })));
const ESPERA = <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;
type Props = { d: DatosPlantillasIm; fila: PlantillaDocFila | null; enUso: PlantillaDocFila | null };

function Editor({ d, fila, enUso }: Props) {
  const ej = d.muestraReceta, formato = ej.cfg.formato;
  const [pl, setPl] = useState<PlantillaDoc>(() => fila?.contenido ?? disenoReceta());
  const [actual, setActual] = useState(fila);
  const [cambios, setCambios] = useState(false);
  const [activo, setActivo] = useState(d.disenoNuevo);
  useEffect(() => { marcarDisenoSucio(cambios); return () => marcarDisenoSucio(false); }, [cambios]);
  const [ocupado, setOcupado] = useState<'' | 'guardar' | 'publicar' | 'activo'>('');
  const [version, setVersion] = useState(0); // reinicia el editor al volver al diseño de siempre
  const o = useMemo(() => opcionesReceta(ej, 'marca'), [ej]);
  const extra = useMemo(() => ({ piezas: o.piezas, css: o.css, aviso: o.aviso }), [o]);
  const enPapel = useMemo(() => alPapel(pl, formato), [pl, formato]);
  const preparar = useMemo(() => (h: string) => incrustar(marcas(h, ej)), [ej]);
  const cambiar = (p: PlantillaDoc) => { setPl(p); setCambios(true); };
  const hacer = async (que: typeof ocupado, fn: () => Promise<void>) => {
    setOcupado(que);
    try { await fn(); } catch (e) { toast('error', (e as Error).message || 'No se pudo completar.'); } finally { setOcupado(''); }
  };
  const guardar = () => hacer('guardar', async () => {
    const r = await guardarHoja({ id: actual?.id, tipo: 'receta', idioma: 'es', nombre: 'Recetas y órdenes', contenido: pl });
    setActual(r.plantilla); setCambios(false); toast('ok', r.msg);
  });
  const publicar = () => hacer('publicar', async () => {
    if (!actual) return;
    if (!(await confirmar({ title: `¿Publicar la versión ${actual.version}?`, html: 'Queda como el diseño en uso de recetas, órdenes, referimientos e indicaciones. Los documentos ya emitidos no cambian: cada uno guarda el diseño con el que salió.', confirmButtonText: 'Publicar' })).isConfirmed) return;
    const r = await publicarHoja(actual.id);
    setActual(r.plantilla); toast('ok', r.msg);
  });
  const restaurar = async () => {
    if (!(await confirmar({ title: '¿Volver al diseño de siempre?', html: 'Se cambia lo que hay en el editor por la hoja de siempre. Lo guardado no se toca hasta que pulse «Guardar borrador».', confirmButtonText: 'Volver al diseño de siempre' })).isConfirmed) return;
    cambiar(disenoReceta()); setVersion((v) => v + 1);
  };
  const interruptor = (v: boolean) => hacer('activo', async () => {
    if (v && !(await confirmar({ title: '¿Usar el diseño nuevo?', html: 'Las recetas y órdenes que se emitan desde ahora saldrán con el diseño publicado. Las ya emitidas no cambian.', confirmButtonText: 'Usar el diseño nuevo' })).isConfirmed) return;
    const r = await ponerHojaNueva(v);
    setActivo(r.activo); toast('ok', r.msg);
  });
  const estado = actual ? `${actual.estado === 'publicada' ? 'Publicada' : 'Borrador'} · versión ${actual.version} · guardada ${fechaHora(actual.actualizado_en)}${actual.actualizado_por ? ` por ${actual.actualizado_por}` : ''}` : 'Sin guardar: es la hoja de siempre.';
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <section className="ck-card flex flex-col gap-4 p-6 max-sm:p-4" aria-label="Diseño de la hoja">
        <div className="flex min-w-0 flex-col gap-2">
          <h2 className="m-0 text-base font-semibold">Diseño de la hoja · recetas, órdenes, referimientos e indicaciones</h2>
          <p className="m-0 text-sm text-muted-foreground">{estado}{enUso && enUso.id !== actual?.id ? ` · En uso: versión ${enUso.version}` : ''}{cambios ? ' · Cambios sin guardar' : ''}</p>
          <p className="m-0 text-sm text-muted-foreground">Papel: {NOMBRE_PAPEL[formato]} (se cambia en «Reglas y papel»). Cada tipo conserva su color, su símbolo y su título.</p>
        </div>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
          <Interruptor checked={activo} disabled={ocupado === 'activo'} onChange={(e) => void interruptor(e.target.checked)}
            etiqueta={<span className="flex flex-col"><b>Usar el diseño nuevo</b><small className="text-muted-foreground">En las recetas y órdenes que se emitan desde ahora</small></span>} />
          <div className="flex flex-wrap gap-2 lg:ml-auto">
            <Boton variante="ghost" icono="rotate-ccw" onClick={() => void restaurar()}>Diseño de siempre</Boton>
            {actual && actual.estado === 'borrador' && !cambios && <Boton variante="soft" icono="check" ocupado={ocupado === 'publicar'} onClick={() => void publicar()}>Publicar</Boton>}
            <Boton variante="primary" icono="save" ocupado={ocupado === 'guardar'} disabled={!cambios && !!actual} onClick={() => void guardar()}>Guardar borrador</Boton>
          </div>
        </div>
      </section>
      <div className="grid min-w-0 gap-6 xl:grid-cols-2">
        <section className="ck-card flex min-w-0 flex-col gap-4 p-6 max-sm:p-4" aria-label="Editor del diseño">
          <Suspense fallback={ESPERA}><EditorDocumento key={version} valor={pl} onCambio={cambiar} piezas={PIEZAS_RECETA} /></Suspense>
        </section>
        <section className="ck-card flex min-w-0 flex-col gap-4 p-6 max-sm:p-4" aria-label="Vista previa">
          <div className="flex flex-col gap-2">
            <h3 className="m-0 text-sm font-semibold">Vista previa</h3>
            <p className="m-0 text-sm text-muted-foreground">Receta de ejemplo con paciente y números ficticios, y los datos reales del centro. Si no cabe, sigue en otra hoja.</p>
          </div>
          <Suspense fallback={ESPERA}><VistaPrevia plantilla={enPapel} datos={o.datos as Record<string, string>} imagenes={o.imagenes} extra={extra} preparar={preparar} titulo="Vista previa de la receta" /></Suspense>
        </section>
      </div>
    </div>
  );
}

export function SeccionHoja({ d }: { d: DatosPlantillasIm }) {
  const lista = useConsulta(CLAVE_HOJA, listarHoja, { mantener: true });
  if (lista.error && !lista.datos) return <p className="text-sm text-destructive" role="alert">No se pudo cargar el diseño: {String(lista.error)}</p>;
  if (!lista.datos) return ESPERA;
  const filas = lista.datos.rows.filter((r) => r.idioma === 'es');
  return <Editor d={d} fila={filas[0] ?? null} enUso={filas.find((f) => f.estado === 'publicada') ?? null} />;
}
