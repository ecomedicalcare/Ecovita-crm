import { useEffect, useState } from 'react';
import { PERFILES_DASH, faltaPermiso, tarjetasDe, tienePermiso, type PanelUsuarioDash, type PerfilDash, type TarjetaDef, type TarjetaPanel } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { Alternar, Apilado, Boton, Cargando, EstadoCarga, Interruptor, Modal, Rotulo, Seleccion, confirmar, toast, useCambios } from '@/kit';
import { ErrorApi } from '@/lib/api';
import { invalidar, ponerConsulta, useConsulta } from '@/lib/consulta';
import { NOTA_PANEL, PIE_PANEL } from '../inicio/clases';
import * as api from './api';
import { ListaTarjetas } from './ListaTarjetas';

/**
 * Gestionar usuario › «Panel principal» (dash-5 y con-6, docs/plan-consultorio.md §4.1):
 * 1. Vista del panel: automática (su ficha de médico o su rol) o una fija.
 * 2. Qué tarjetas ve: las de su perfil o las que se le marquen aquí, siempre dentro de sus permisos.
 * 3. Si puede personalizar su panel. 4. Restablecer su panel. Todo queda en la bitácora.
 */
type Forma = { vista: PerfilDash | ''; personalizar: boolean; propias: boolean; elegidas: TarjetaPanel[] };
const VACIA: Forma = { vista: '', personalizar: true, propias: false, elegidas: [] };
const mensajeDe = (e: unknown) => (e instanceof ErrorApi ? e.message : 'No se pudo guardar. Revisa la conexión e inténtalo de nuevo.');

export function ModalPanel({ u, onCerrar }: { u: { id: number; nombre: string } | null; onCerrar: () => void }) {
  const id = u?.id ?? 0, clave = api.clavePanel(id);
  const q = useConsulta<PanelUsuarioDash>(clave, () => api.panel(id), { activa: !!u, frescoMs: 0 }), d = q.datos;
  const [f, setF] = useState<Forma>(VACIA), [ocupado, setOcupado] = useState<'' | 'guardar' | 'restablecer'>(''), [carga, setCarga] = useState(0);
  const { sucio, preguntar, cerrarCon } = useCambios({ ...f, elegidas: f.propias ? [...f.elegidas].sort() : [] }, !!u && !!d, carga, 'Los cambios de su panel no se han guardado.');
  useEffect(() => {
    // Lo que llegue por detrás no borra lo que ya se está marcando
    if (!d || !u || sucio) return;
    setF({ vista: d.vista ?? '', personalizar: d.personalizar, propias: !!d.otorgadas, elegidas: d.otorgadas ?? [] });
    setCarga((n) => n + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d, u]);

  const perfil = f.vista || d?.automatica || 'general', superadmin = d?.rol === 'superadmin';
  const falta = (t: TarjetaDef) => (d ? faltaPermiso(t, (p) => tienePermiso(d.permisos, d.rol, p)) : null);
  const delPerfil = (p: PerfilDash) => d?.por_rol[p] ?? tarjetasDe(p).map((t) => t.id);
  const puede = (l: readonly TarjetaPanel[], p: PerfilDash = perfil) => tarjetasDe(p).filter((t) => !falta(t) && l.includes(t.id)).map((t) => t.id);
  const lista = f.propias ? f.elegidas : delPerfil(perfil), ven = puede(lista).length;
  const vacia = f.propias && ven === 0;

  // Se guarda también lo marcado que hoy le bloquea un permiso: si se lo devuelven, la tarjeta vuelve sola
  const guardar = async () => {
    setOcupado('guardar');
    try {
      ponerConsulta(clave, await api.guardarPanel(id, { vista: f.vista || null, personalizar: f.personalizar, otorgadas: f.propias && !superadmin ? f.elegidas : null }));
      invalidar('/api/dashboard/');
      toast('ok', 'Panel guardado.');
      onCerrar();
    } catch (e) { toast('error', mensajeDe(e)); } finally { setOcupado(''); }
  };
  const restablecer = async () => {
    const r = await confirmar({ title: '¿Restablecer su panel?', text: 'Vuelve el orden de siempre y se muestran las tarjetas que esa persona ocultó. Las que le otorgaste no cambian.', confirmButtonText: 'Restablecer', cancelButtonText: 'Cancelar' });
    if (!r.isConfirmed) return;
    setOcupado('restablecer');
    try { await api.guardarPanel(id, { restablecer: true }); toast('ok', 'Su panel volvió al orden de siempre.'); } catch (e) { toast('error', mensajeDe(e)); } finally { setOcupado(''); }
  };

  return (
    <Modal abierto={!!u} onCerrar={onCerrar} antesDeCerrar={preguntar} titulo="Panel principal" subtitulo={u?.nombre ? `Qué ve ${u.nombre} al entrar a Ecognia` : undefined} icono="layout-dashboard"
      pie={<>
        <Boton variante="ghost" disabled={!!ocupado} onClick={cerrarCon(onCerrar)}>Cancelar</Boton>
        <Boton variante="primary" icono="check" ocupado={ocupado === 'guardar'} disabled={!d || !!ocupado || vacia} onClick={() => void guardar()}>Guardar el panel</Boton>
      </>}>
      <EstadoCarga q={{ ...q, error: d ? null : q.error }} titulo="No se pudo cargar su panel" cargando={<Cargando n={2} />}>
        {d && (
          <Apilado>
            <Seleccion etiqueta="Vista del panel" valor={f.vista}
              onCambiar={(v) => { const p = (v || d.automatica) as PerfilDash; setF({ ...f, vista: v as Forma['vista'], elegidas: p === perfil ? f.elegidas : puede(delPerfil(p), p) }); }}
              opciones={[{ valor: '', etiqueta: `Automática (${PERFILES_DASH[d.automatica].nombre})` }, ...(Object.keys(PERFILES_DASH) as PerfilDash[]).map((p) => ({ valor: p, etiqueta: PERFILES_DASH[p].nombre }))]} />
            {superadmin ? <Aviso>Es superadministrador: siempre ve todas las tarjetas.</Aviso> : (
              <section className="grid min-w-0 gap-4" aria-label="Tarjetas que ve">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Rotulo>Tarjetas que ve · {ven} de {tarjetasDe(perfil).length}</Rotulo>
                  <Alternar etiqueta="Qué tarjetas ve" valor={f.propias ? 'propias' : 'perfil'} onCambiar={(v) => setF({ ...f, propias: v === 'propias', elegidas: f.elegidas.length ? f.elegidas : puede(delPerfil(perfil)) })}
                    opciones={[{ valor: 'perfil', etiqueta: 'Las de su perfil' }, { valor: 'propias', etiqueta: 'Elegirlas' }]} />
                </div>
                <ListaTarjetas perfil={perfil} elegidas={lista} falta={falta} quieta={!!ocupado} onCambiar={f.propias ? (elegidas) => setF({ ...f, elegidas }) : undefined} />
                {vacia ? <Aviso tono="aviso">Marca al menos una tarjeta, o vuelve a «Las de su perfil».</Aviso>
                  : <small className={NOTA_PANEL}>Los permisos mandan: para que vea una tarjeta bloqueada, dale primero su permiso en «Permisos».</small>}
              </section>
            )}
            <Interruptor etiqueta="Puede personalizar su panel (ocultar, ordenar y fijar tarjetas)" checked={f.personalizar} onChange={(e) => setF({ ...f, personalizar: e.target.checked })} />
            <div className={PIE_PANEL}>
              <Boton variante="ghost" icono="rotate-ccw" ocupado={ocupado === 'restablecer'} disabled={!!ocupado} onClick={() => void restablecer()}>Restablecer su panel</Boton>
              <small>Quita el orden, lo oculto y lo fijado por esa persona.</small>
            </div>
          </Apilado>
        )}
      </EstadoCarga>
    </Modal>
  );
}
