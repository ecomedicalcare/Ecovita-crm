import { useState } from 'react';
import { MODALIDAD_PACS, SECCIONES_INFORME, type FrasePacs } from '@ecovita/shared';
import { Boton, BotonIcono, Celda, Icono, Tabla, Vacio, confirmar, nf, toast } from '@/kit';
import { Skeleton } from '@/components/ui/skeleton';
import { useConsulta } from '@/lib/consulta';
import { Migas } from '../../comun/Bloques';
import * as api from '../../api';
import { ModalFrase } from './ModalFrase';

/**
 * inf-4 (plan-informe-pacs §B, Carlos 21-dic-2026): Plantillas › Frases rápidas. La lista de frases que se abren con
 * «/» en el informe: atajo, título, modalidad, sección y estado; crear, cambiar, activar/desactivar y borrar. Pide
 * puede_editar_pacs, como las plantillas.
 */
const SEC = Object.fromEntries(SECCIONES_INFORME.map((s) => [s.k, s.t])) as Record<string, string>;
const error = (e: unknown) => toast('error', e instanceof Error ? e.message : String(e));

export default function PaginaFrases() {
  const { datos: l, error: err } = useConsulta(api.CLAVE_FRASES, api.frases);
  const [pedido, setPedido] = useState<{ frase: FrasePacs | null } | null>(null);
  const activar = async (f: FrasePacs) => {
    try { const r = await api.guardarFrase({ ...f, frase_id: f.id, activa: !f.activa }); toast('ok', f.activa ? 'Frase desactivada.' : r.msg); } catch (e) { error(e); }
  };
  const borrar = async (f: FrasePacs) => {
    if (!(await confirmar({ icon: 'warning', title: `¿Borrar la frase «/${f.atajo}»?`, text: 'Deja de ofrecerse en el informe. Lo ya escrito no cambia.', confirmButtonText: 'Borrar' })).isConfirmed) return;
    try { toast('ok', (await api.borrarFrase(f.id)).msg ?? 'Frase borrada.'); } catch (e) { error(e); }
  };
  if (err) return <div className="ck-page"><Vacio error icono="circle-x" titulo="No se pudieron cargar las frases" detalle={String(err)} /></div>;
  return (
    <div className="ck-page ck-apilado">
      <Migas tramos={[{ t: 'PACS', a: api.rutas.lista, icono: 'monitor' }, { t: 'Plantillas de informe', a: api.rutas.plantillas }, { t: 'Frases rápidas' }]} />
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="zap" /></span> Frases rápidas</h1>
          <p className="ck-sub">En el informe, escribe «/» y el atajo (por ejemplo «/quiste») para insertar la frase con sus campos.</p></div>
        <Boton variante="primary" icono="plus" onClick={() => setPedido({ frase: null })}>Nueva frase</Boton>
      </header>
      <section className="grid min-w-0 gap-4" aria-live="polite">
        {!l ? <div className="grid gap-4" aria-busy="true"><Skeleton className="h-10" /><Skeleton className="h-64" /></div>
          : !l.length ? <Vacio icono="zap" titulo="Todavía no hay frases rápidas" detalle="Crea las que más repites: un quiste simple, una adenopatía, una tiroides normal…"
            extra={<Boton variante="primary" icono="plus" onClick={() => setPedido({ frase: null })}>Crear la primera</Boton>} />
          : <>
            <p className="m-0 text-sm font-semibold text-muted-foreground"><b className="text-foreground">{nf(l.length)}</b> {l.length === 1 ? 'frase' : 'frases'}</p>
            <div className="ck-lista">
              <Tabla etiqueta="Frases rápidas" cols="minmax(8rem, .8fr) minmax(12rem, 1.6fr) minmax(7rem, .8fr) minmax(9rem, 1fr) minmax(6rem, .6fr) minmax(9rem, .8fr)"
                cabeceras={['Atajo', 'Título', 'Modalidad', 'Sección', 'Estado']}>
                {l.map((f) => (
                  <div key={f.id} role="row" className="ck-fila">
                    <Celda etiqueta="Atajo"><span className="font-mono text-sm text-primary">/{f.atajo}</span></Celda>
                    <Celda etiqueta="Título"><span className="font-semibold">{f.titulo}</span></Celda>
                    <Celda etiqueta="Modalidad">{f.modalidad ? MODALIDAD_PACS[f.modalidad].l : 'Todas'}</Celda>
                    <Celda etiqueta="Sección">{f.seccion ? SEC[f.seccion] : 'Cualquiera'}</Celda>
                    <Celda etiqueta="Estado"><span className={f.activa ? 'text-success' : 'text-muted-foreground'}>{f.activa ? 'Activa' : 'Inactiva'}</span></Celda>
                    <div className="ck-fila__acts" role="cell">
                      <BotonIcono icono="pencil" etiqueta={`Editar «/${f.atajo}»`} onClick={() => setPedido({ frase: f })} />
                      <BotonIcono icono={f.activa ? 'eye-off' : 'power'} etiqueta={f.activa ? `Desactivar «/${f.atajo}»` : `Activar «/${f.atajo}»`} onClick={() => void activar(f)} />
                      <BotonIcono icono="trash-2" tono="danger" etiqueta={`Borrar «/${f.atajo}»`} onClick={() => void borrar(f)} />
                    </div>
                  </div>
                ))}
              </Tabla>
            </div>
          </>}
      </section>
      <ModalFrase pedido={pedido} onCerrar={() => setPedido(null)} />
    </div>
  );
}
