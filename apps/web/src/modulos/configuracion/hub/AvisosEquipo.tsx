import { useState } from 'react';
import { temaAviso, tienePermiso, type EquipoAvisos, type PerfilAviso } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { Seleccion } from '@/components/ecognia/Campos';
import { Insignia } from '@/components/ecognia/Insignias';
import { Boton, BotonIcono, Cargando, Celda, CeldaAcciones, CeldaPrincipal, confirmar, Fila, Tabla, TarjetasCifra, toast, Vacio, nf } from '@/kit';
import { ErrorApi } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { asignarPerfil, cierreDePrueba, CLAVE_EQUIPO, eliminarPerfil, leerEquipo } from '@/modulos/avisos/api';
import { Tarjeta } from '../empresa/piezas';
import { AYUDA } from '../clases';
import { ModalPerfilAviso } from './ModalPerfilAviso';

/**
 * Configuración › Notificaciones › Avisos al equipo (av-1, plan docs/plan-avisos-tiempo-real.md): quién recibe qué y los
 * perfiles de aviso. El privilegio se da con los permisos «Avisos al celular» (Usuarios › Permisos); aquí solo se elige
 * qué recibe cada quien dentro de lo que su permiso le da.
 */
const COLS_PERSONAS = 'minmax(12rem, 1.6fr) minmax(10rem, 1.6fr) minmax(11rem, 1fr)';
const COLS_PERFILES = 'minmax(10rem, 1.4fr) minmax(12rem, 2fr) minmax(6rem, .6fr)';
const PROPIOS = '__propios__';

export function AvisosEquipo() {
  const { datos: d, error } = useConsulta<EquipoAvisos>(CLAVE_EQUIPO, (s) => leerEquipo(s));
  const [editar, setEditar] = useState<PerfilAviso | null | undefined>(undefined);
  const [ocupado, setOcupado] = useState(0);
  const { usuario } = useAuth();
  const conCaja = tienePermiso(usuario?.permisos ?? [], usuario?.rol, 'puede_avisos_caja');
  const [enviando, setEnviando] = useState(false);
  // av-4: el cierre del día sale solo a las 20:00; esto lo manda ahora, solo a quien lo pide, para ver cómo llega
  const probarCierre = async () => {
    setEnviando(true);
    try { const r = await cierreDePrueba(); toast(r.ok ? 'ok' : 'error', r.ok ? 'Te enviamos el cierre de hoy (hasta ahora) a tu correo.' : r.error ?? 'No se pudo enviar.'); }
    catch (x) { toast('error', x instanceof ErrorApi ? x.message : 'No se pudo enviar el cierre.'); }
    setEnviando(false);
  };

  const asignar = async (uid: number, nombre: string, valor: string) => {
    if (valor === PROPIOS) return;
    setOcupado(uid);
    try {
      const r = await asignarPerfil(uid, Number(valor) || 0);
      toast(r.omitidos.length ? 'warn' : 'ok', r.omitidos.length ? `${nombre}: le faltan permisos para ${r.omitidos.join(', ')}.` : `Avisos de ${nombre} actualizados.`);
    } catch (x) { toast('error', x instanceof ErrorApi ? x.message : 'No se pudo asignar el perfil.'); }
    setOcupado(0);
  };
  const borrar = async (p: PerfilAviso) => {
    if (!(await confirmar({ title: `¿Eliminar el perfil «${p.nombre}»?`, text: 'Quien lo tenía conserva sus avisos como propios.', confirmButtonText: 'Eliminar perfil', confirmButtonColor: 'danger' })).isConfirmed) return;
    try { await eliminarPerfil(p.id); toast('ok', `Perfil «${p.nombre}» eliminado. Quien lo tenía conserva sus avisos.`); }
    catch (x) { toast('error', x instanceof ErrorApi ? x.message : 'No se pudo eliminar el perfil.'); }
  };

  return (
    <Tarjeta id="cfgNtAvisos" icono="bell-ring" tinte="teal" titulo="Avisos al equipo" desc="Quién recibe en su celular los cobros, la caja, la asistencia y las irregularidades"
      extra={<div className="flex flex-wrap gap-2">
        {conCaja && <Boton variante="ghost" icono="mail" ocupado={enviando} onClick={() => void probarCierre()}>Enviarme el cierre de hoy</Boton>}
        <Boton variante="ghost" icono="plus" onClick={() => setEditar(null)}>Nuevo perfil</Boton></div>}>
      {error && !d ? <Vacio icono="bell-off" titulo="No se pudieron cargar los avisos del equipo" detalle={error} error /> : !d ? <Cargando /> : <>
        <TarjetasCifra etiqueta="Avisos de los últimos 7 días" cifras={[
          { icono: 'users-round', etiqueta: 'Reciben avisos', valor: nf(d.personas.filter((p) => p.suscripciones.some((s) => s.activo)).length) },
          { icono: 'send', etiqueta: 'Enviados (7 días)', valor: nf(d.enviados7d) },
          { icono: 'circle-x', etiqueta: 'Fallidos (7 días)', valor: nf(d.fallidos7d), alerta: d.fallidos7d > 0 }]} />
        <p className={AYUDA}>El privilegio se da por persona en Usuarios › Permisos › Avisos al celular. Cada quien puede afinar los suyos en Perfil › Avisos.</p>
        <Tabla etiqueta="Personas y sus avisos" cols={COLS_PERSONAS} cabeceras={['Persona', 'Recibe', 'Perfil']} acciones={false}>
          {d.personas.map((p) => {
            const activas = p.suscripciones.filter((s) => s.activo);
            const valor = p.perfil ? String(d.perfiles.find((x) => x.nombre === p.perfil)?.id ?? PROPIOS) : activas.length ? PROPIOS : '0';
            return (
              <Fila key={p.id} datos={{ 'data-usuario': p.id }}>
                <CeldaPrincipal nombre={p.nombre} detalle={p.temas.length ? `${p.temas.length} tema${p.temas.length === 1 ? '' : 's'} con permiso` : 'Sin permisos de avisos'} />
                <Celda etiqueta="Recibe">{activas.length
                  ? <span className="flex flex-wrap gap-2">{activas.map((s) => <Insignia key={s.tema + s.canal} tono="info">{temaAviso(s.tema)?.titulo ?? s.tema}</Insignia>)}</span>
                  : <small className="text-xs text-muted-foreground">Nada</small>}</Celda>
                <Celda etiqueta="Perfil">
                  <Seleccion aria-label={`Perfil de avisos de ${p.nombre}`} className="w-full" valor={valor} deshabilitada={!p.temas.length || ocupado === p.id}
                    onCambiar={(v) => void asignar(p.id, p.nombre, v)} opciones={[
                      { valor: '0', etiqueta: 'Sin avisos' },
                      ...(valor === PROPIOS ? [{ valor: PROPIOS, etiqueta: 'Elegidos por la persona' }] : []),
                      ...d.perfiles.map((x) => ({ valor: String(x.id), etiqueta: x.nombre }))]} />
                </Celda>
              </Fila>);
          })}
        </Tabla>
        <section className="grid gap-2" aria-label="Perfiles de aviso">
        <h4 className="m-0 text-sm font-bold text-foreground">Perfiles de aviso</h4>
        {!d.perfiles.length ? <Vacio icono="bell" titulo="Sin perfiles" detalle="Crea uno con «Nuevo perfil» para asignarlo de un toque." />
          : <Tabla etiqueta="Perfiles de aviso" cols={COLS_PERFILES} cabeceras={['Perfil', 'Trae', 'Personas']}>
            {d.perfiles.map((x) => (
              <Fila key={x.id}>
                <CeldaPrincipal nombre={x.nombre} onAbrir={() => setEditar(x)} />
                <Celda etiqueta="Trae"><span className="flex flex-wrap gap-2">{x.suscripciones.filter((s) => s.activo).map((s) => <Insignia key={s.tema + s.canal}>{temaAviso(s.tema)?.titulo ?? s.tema}</Insignia>)}</span></Celda>
                <Celda etiqueta="Personas" num><b>{nf(x.usuarios)}</b></Celda>
                <CeldaAcciones>
                  <BotonIcono icono="pencil" etiqueta={`Editar ${x.nombre}`} onClick={() => setEditar(x)} />
                  <BotonIcono icono="trash-2" etiqueta={`Eliminar ${x.nombre}`} onClick={() => void borrar(x)} />
                </CeldaAcciones>
              </Fila>))}
          </Tabla>}
        </section>
      </>}
      <ModalPerfilAviso abierto={editar !== undefined} perfil={editar ?? null} onCerrar={() => setEditar(undefined)} />
    </Tarjeta>
  );
}
