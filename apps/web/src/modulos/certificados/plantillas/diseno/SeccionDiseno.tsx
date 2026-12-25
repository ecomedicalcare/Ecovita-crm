import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import type { PdfCert, PlantillaDoc, PlantillaDocFila } from '@ecovita/shared';
import { Alternar, Boton, Interruptor, confirmar, toast } from '@/kit';
import { fechaHora } from '@/kit/formato';
import { useConsulta } from '@/lib/consulta';
import { paginarDocumento } from '@/kit/documento/paginar';
import { guardar as descargar, htmlABytes, incrustar } from '../../../docmed/pdf/bytes';
import { PIEZAS_CERT, cambiarPapel, disenoBase } from '../../diseno/base';
import { opcionesCert } from '../../diseno/armar';
import { CLAVE_DIS, claveEstado, estadoDiseno, guardarDiseno, listarDisenos, ponerActivo, publicarDiseno } from './api';
import { marcarDisenoSucio } from './sucio';

/**
 * doc-2 (F1–F5): el diseño del certificado de un idioma con el motor de bloques. Encabezado, pie y página los comparten
 * los 6 tipos; las piezas del sistema (membrete, datos del paciente, firmas, QR…) se mueven o se quitan. La vista previa
 * usa un certificado ficticio con el logo, los sellos y la firma reales, y es el mismo dibujo que sale en el PDF.
 */
const EditorDocumento = lazy(() => import('@/kit/documento/EditorDocumento').then((m) => ({ default: m.EditorDocumento })));
const VistaPrevia = lazy(() => import('@/kit/documento/VistaPrevia').then((m) => ({ default: m.VistaPrevia })));
const PAPELES = [{ valor: 'carta', etiqueta: 'Carta' }, { valor: 'media_carta', etiqueta: 'Media carta' }];
const ESPERA = <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;
type Props = { idioma: string; nombre: string; fila: PlantillaDocFila | null; enUso: PlantillaDocFila | null; activo: boolean; ejemplo: PdfCert };

function Editor({ idioma, nombre, fila, enUso, activo, ejemplo }: Props) {
  const [pl, setPl] = useState<PlantillaDoc>(() => fila?.contenido ?? disenoBase('carta'));
  const [actual, setActual] = useState(fila);
  const [cambios, setCambios] = useState(false);
  useEffect(() => { marcarDisenoSucio(cambios); return () => marcarDisenoSucio(false); }, [cambios]);
  const [ocupado, setOcupado] = useState<'' | 'guardar' | 'pdf' | 'publicar' | 'activo'>('');
  const [version, setVersion] = useState(0); // reinicia el editor al volver al diseño de siempre
  const o = useMemo(() => opcionesCert(ejemplo, 'marca'), [ejemplo]);
  const extra = useMemo(() => ({ piezas: o.piezas, css: o.css, aviso: o.aviso }), [o]);
  const cambiar = (p: PlantillaDoc) => { setPl(p); setCambios(true); };
  const papel = (v: string) => { if (v === pl.pagina.papel) return; cambiar(cambiarPapel(pl, v as 'carta')); setVersion((x) => x + 1); };
  const hacer = async (que: typeof ocupado, fn: () => Promise<void>) => {
    setOcupado(que);
    try { await fn(); } catch (e) { toast('error', (e as Error).message || 'No se pudo completar.'); } finally { setOcupado(''); }
  };
  const guardar = () => hacer('guardar', async () => {
    const r = await guardarDiseno({ id: actual?.id, tipo: 'certificado', idioma, nombre: `Certificado médico · ${nombre}`, contenido: pl });
    setActual(r.plantilla); setCambios(false); toast('ok', r.msg);
  });
  const publicar = () => hacer('publicar', async () => {
    if (!actual) return;
    if (!(await confirmar({ title: `¿Publicar la versión ${actual.version}?`, html: `Queda como el diseño en uso del certificado en ${nombre.toLowerCase()}. Los certificados ya emitidos no cambian: cada uno guarda el diseño con el que salió.`, confirmButtonText: 'Publicar' })).isConfirmed) return;
    const r = await publicarDiseno(actual.id);
    setActual(r.plantilla); toast('ok', r.msg);
  });
  const pdf = () => hacer('pdf', async () => {
    const d = await paginarDocumento(pl, o); // las mismas opciones que la vista previa: el PDF es lo que se ve
    descargar(new Blob([(await htmlABytes(d.html, d.ancho, d.alto, '/api/certificados/archivo')) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), `certificado-diseno-${idioma}.pdf`);
  });
  const restaurar = async () => {
    if (!(await confirmar({ title: '¿Volver al diseño de siempre?', html: 'Se cambia lo que hay en el editor por el certificado de siempre. Lo guardado no se toca hasta que pulse «Guardar borrador».', confirmButtonText: 'Volver al diseño de siempre' })).isConfirmed) return;
    cambiar(disenoBase(pl.pagina.papel === 'media_carta' ? 'media_carta' : 'carta')); setVersion((v) => v + 1);
  };
  const interruptor = (v: boolean) => hacer('activo', async () => {
    if (v && !(await confirmar({ title: '¿Usar el diseño nuevo?', html: 'Los certificados que se emitan desde ahora saldrán con el diseño publicado de su idioma (si un idioma no tiene, sale el de siempre). Los ya emitidos no cambian.', confirmButtonText: 'Usar el diseño nuevo' })).isConfirmed) return;
    toast('ok', (await ponerActivo(v)).msg);
  });
  const estado = actual ? `${actual.estado === 'publicada' ? 'Publicada' : 'Borrador'} · versión ${actual.version} · guardada ${fechaHora(actual.actualizado_en)}${actual.actualizado_por ? ` por ${actual.actualizado_por}` : ''}` : 'Sin guardar: es el diseño de siempre.';
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <section className="ck-card flex flex-col gap-4 p-6 max-sm:p-4" aria-label="Diseño del certificado">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <h2 className="m-0 text-base font-semibold">Diseño del certificado · {nombre}</h2>
            <p className="m-0 text-sm text-muted-foreground">{estado}{enUso && enUso.id !== actual?.id ? ` · En uso: versión ${enUso.version}` : ''}{cambios ? ' · Cambios sin guardar' : ''}</p>
          </div>
          <Alternar className="self-start lg:self-auto" etiqueta="Papel" opciones={PAPELES} valor={pl.pagina.papel === 'media_carta' ? 'media_carta' : 'carta'} onCambiar={papel} />
        </div>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
          <Interruptor checked={activo} disabled={ocupado === 'activo'} onChange={(e) => void interruptor(e.target.checked)}
            etiqueta={<span className="flex flex-col"><b>Usar el diseño nuevo</b><small className="text-muted-foreground">En los certificados que se emitan desde ahora, en todos los idiomas</small></span>} />
          <div className="flex flex-wrap gap-2 lg:ml-auto">
            <Boton variante="ghost" icono="rotate-ccw" onClick={() => void restaurar()}>Diseño de siempre</Boton>
            <Boton variante="ghost" icono="file-down" ocupado={ocupado === 'pdf'} onClick={() => void pdf()}>Descargar PDF</Boton>
            {actual && actual.estado === 'borrador' && !cambios && <Boton variante="soft" icono="check" ocupado={ocupado === 'publicar'} onClick={() => void publicar()}>Publicar</Boton>}
            <Boton variante="primary" icono="save" ocupado={ocupado === 'guardar'} disabled={!cambios && !!actual} onClick={() => void guardar()}>Guardar borrador</Boton>
          </div>
        </div>
      </section>
      <div className="grid min-w-0 gap-6 xl:grid-cols-2">
        <section className="ck-card flex min-w-0 flex-col gap-4 p-6 max-sm:p-4" aria-label="Editor del diseño">
          <Suspense fallback={ESPERA}><EditorDocumento key={version} valor={pl} onCambio={cambiar} piezas={PIEZAS_CERT} /></Suspense>
        </section>
        <section className="ck-card flex min-w-0 flex-col gap-4 p-6 max-sm:p-4" aria-label="Vista previa">
          <div className="flex flex-col gap-2">
            <h3 className="m-0 text-sm font-semibold">Vista previa</h3>
            <p className="m-0 text-sm text-muted-foreground">Paciente y números ficticios; logo, sellos y firma reales. Si el texto no cabe, sigue en otra hoja.</p>
          </div>
          <Suspense fallback={ESPERA}><VistaPrevia plantilla={pl} datos={o.datos as Record<string, string>} imagenes={o.imagenes} extra={extra} preparar={incrustar} titulo="Vista previa del certificado" /></Suspense>
        </section>
      </div>
    </div>
  );
}

export default function SeccionDiseno({ idioma, nombre }: { idioma: string; nombre: string }) {
  const lista = useConsulta(CLAVE_DIS, listarDisenos, { mantener: true });
  const est = useConsulta(claveEstado(idioma), () => estadoDiseno(idioma), { mantener: true });
  const error = lista.error ?? est.error;
  if (error && (!lista.datos || !est.datos)) return <p className="text-sm text-destructive" role="alert">No se pudo cargar el diseño: {String(error)}</p>;
  if (!lista.datos || !est.datos) return ESPERA;
  const filas = lista.datos.rows.filter((r) => r.idioma === idioma);
  return <Editor key={idioma} idioma={idioma} nombre={nombre} fila={filas[0] ?? null} enUso={filas.find((f) => f.estado === 'publicada') ?? null} activo={est.datos.activo} ejemplo={est.datos.ejemplo} />;
}
