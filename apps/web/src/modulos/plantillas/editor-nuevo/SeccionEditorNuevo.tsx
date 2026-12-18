import { Suspense, lazy, useState } from 'react';
import { DATOS_EJEMPLO, certificadoEjemplo, dibujarDocumento, medidaPapel, type PlantillaDoc, type PlantillaDocFila } from '@ecovita/shared';
import { Alternar, Boton, confirmar, toast } from '@/kit';
import { fechaHora } from '@/kit/formato';
import { useConsulta } from '@/lib/consulta';
import { guardar as descargar, htmlABytes } from '../../docmed/pdf/bytes';
import { CLAVE_DOC, guardarPlantilla, listar, publicarPlantilla } from './api';

/**
 * doc-1 (E2, Carlos 18-dic-2026): «Editor nuevo · prueba» dentro de Plantillas, solo para el superadmin. Arma un
 * certificado con el motor de bloques, lo muestra en vivo con datos ficticios y saca el PDF con el mismo dibujante.
 * No reemplaza nada todavía: Certificados pasa al motor en doc-2.
 */
const EditorDocumento = lazy(() => import('@/kit/documento/EditorDocumento').then((m) => ({ default: m.EditorDocumento })));
const VistaPrevia = lazy(() => import('@/kit/documento/VistaPrevia').then((m) => ({ default: m.VistaPrevia })));
const PAPELES = [{ valor: 'carta', etiqueta: 'Carta' }, { valor: 'media_carta', etiqueta: 'Media carta' }];
const ESPERA = <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;

function Editor({ fila }: { fila: PlantillaDocFila | null }) {
  const [pl, setPl] = useState<PlantillaDoc>(() => fila?.contenido ?? certificadoEjemplo('carta'));
  const [actual, setActual] = useState(fila);
  const [cambios, setCambios] = useState(false);
  const [ocupado, setOcupado] = useState<'' | 'guardar' | 'pdf' | 'publicar'>('');
  const [version, setVersion] = useState(0); // reinicia el editor al restaurar el ejemplo
  const cambiar = (p: PlantillaDoc) => { setPl(p); setCambios(true); };
  const papel = (v: string) => {
    const base = certificadoEjemplo(v as 'carta');
    cambiar({ ...pl, pagina: { ...pl.pagina, papel: base.pagina.papel, orientacion: base.pagina.orientacion, margenes: base.pagina.margenes, altoEncabezado: base.pagina.altoEncabezado, altoPie: base.pagina.altoPie, tamano: base.pagina.tamano } });
  };
  const hacer = async (que: typeof ocupado, fn: () => Promise<void>) => {
    setOcupado(que);
    try { await fn(); } catch (e) { toast('error', (e as Error).message || 'No se pudo completar.'); } finally { setOcupado(''); }
  };
  const guardar = () => hacer('guardar', async () => {
    const r = await guardarPlantilla({ id: actual?.id, tipo: 'certificado', idioma: 'es', nombre: actual?.nombre ?? 'Certificado médico', contenido: pl });
    setActual(r.plantilla); setCambios(false); toast('ok', r.msg);
  });
  const publicar = () => hacer('publicar', async () => {
    if (!actual) return;
    if (!(await confirmar({ title: `¿Publicar la versión ${actual.version}?`, html: 'Queda como la plantilla en uso del certificado. Todavía no cambia los certificados que se emiten (eso llega en doc-2).', confirmButtonText: 'Publicar' })).isConfirmed) return;
    const r = await publicarPlantilla(actual.id);
    setActual(r.plantilla); toast('ok', r.msg);
  });
  const pdf = () => hacer('pdf', async () => {
    // Las mismas opciones que la vista previa: el PDF es exactamente lo que se ve (la prueba e2e 16 lo compara)
    const d = dibujarDocumento(pl, { datos: DATOS_EJEMPLO, vacio: 'marca', titulo: 'Vista previa del certificado' });
    const [ancho, alto] = medidaPapel(pl.pagina);
    descargar(new Blob([(await htmlABytes(d.html, ancho, alto)) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), 'certificado-prueba.pdf');
  });
  const restaurar = async () => {
    if (!(await confirmar({ title: '¿Volver al certificado de ejemplo?', html: 'Se cambia lo que hay en el editor por el ejemplo. Lo guardado no se toca hasta que pulse «Guardar borrador».', confirmButtonText: 'Volver al ejemplo' })).isConfirmed) return;
    cambiar(certificadoEjemplo(pl.pagina.papel === 'media_carta' ? 'media_carta' : 'carta')); setVersion((v) => v + 1);
  };

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <section className="ck-card flex flex-col gap-4 p-6 max-sm:p-4 lg:flex-row lg:items-center" aria-label="Plantilla">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <h2 className="m-0 text-base font-semibold">Certificado médico · motor de bloques</h2>
          <p className="m-0 text-sm text-muted-foreground">
            {actual ? `${actual.estado === 'publicada' ? 'Publicada' : 'Borrador'} · versión ${actual.version} · guardada ${fechaHora(actual.actualizado_en)}${actual.actualizado_por ? ` por ${actual.actualizado_por}` : ''}` : 'Sin guardar: es el certificado de ejemplo.'}
            {cambios ? ' · Cambios sin guardar' : ''}
          </p>
        </div>
        <Alternar className="self-start lg:self-auto" etiqueta="Papel" opciones={PAPELES} valor={pl.pagina.papel === 'media_carta' ? 'media_carta' : 'carta'} onCambiar={papel} />
        <div className="flex flex-wrap gap-2">
          <Boton variante="ghost" icono="rotate-ccw" onClick={() => void restaurar()}>Volver al ejemplo</Boton>
          <Boton variante="ghost" icono="file-down" ocupado={ocupado === 'pdf'} onClick={() => void pdf()}>Descargar PDF</Boton>
          {actual && actual.estado === 'borrador' && !cambios && <Boton variante="soft" icono="check" ocupado={ocupado === 'publicar'} onClick={() => void publicar()}>Publicar</Boton>}
          <Boton variante="primary" icono="save" ocupado={ocupado === 'guardar'} disabled={!cambios && !!actual} onClick={() => void guardar()}>Guardar borrador</Boton>
        </div>
      </section>
      <div className="grid min-w-0 gap-6 xl:grid-cols-2">
        <section className="ck-card flex min-w-0 flex-col gap-4 p-6 max-sm:p-4" aria-label="Editor">
          <Suspense fallback={ESPERA}><EditorDocumento key={version} valor={pl} onCambio={cambiar} /></Suspense>
        </section>
        <section className="ck-card flex min-w-0 flex-col gap-4 p-6 max-sm:p-4" aria-label="Vista previa">
          <div className="flex flex-col gap-2">
            <h3 className="m-0 text-sm font-semibold">Vista previa</h3>
            <p className="m-0 text-sm text-muted-foreground">Con datos ficticios. Es el mismo dibujo que sale en el PDF y en el correo.</p>
          </div>
          <Suspense fallback={ESPERA}><VistaPrevia plantilla={pl} datos={DATOS_EJEMPLO} titulo="Vista previa del certificado" /></Suspense>
        </section>
      </div>
    </div>
  );
}

export default function SeccionEditorNuevo() {
  const { datos, error } = useConsulta(CLAVE_DOC, listar, { mantener: true });
  if (error && !datos) return <p className="text-sm text-destructive" role="alert">No se pudieron cargar las plantillas: {String(error)}</p>;
  if (!datos) return ESPERA;
  return <Editor fila={datos.rows[0] ?? null} />;
}
