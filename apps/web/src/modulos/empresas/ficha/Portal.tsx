import { useState } from 'react';
import type { PortalUsuario } from '@ecovita/shared';
import { Boton, BotonIcono, Celda, Filas, Icono, Modal, Vacio, abrirMenu, confirmar, fecha, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { accionCuenta, agregarCuenta, claveCuentas, cuentas } from './api-portal';
import { ERROR, SECCION_TITULO } from '../clases';

/**
 * Portal de la empresa desde su ficha (empresas-7, plan-empresas §10): quién de RR. HH. entra al portal. Cada cuenta
 * entra con un enlace de un solo uso que le llega al correo (sin contraseña) y nunca tiene permisos del CRM. Ahí ve su
 * nómina con estado y aptitud, certificados, cotizaciones, facturas y saldo, y puede subir la nómina actualizada.
 */
export function PortalEmpresa({ id }: { id: number }) {
  const { datos: l, error } = useConsulta(claveCuentas(id), () => cuentas(id));
  const [nuevo, setNuevo] = useState(false);
  const hacer = async (c: PortalUsuario, a: 'enlace' | 'activar' | 'desactivar' | 'quitar') => {
    if (a === 'quitar' && !(await confirmar({ title: `¿Quitar el acceso de ${c.nombre}?`, text: 'Se cierra su sesión y ya no podrá pedir el enlace.', icon: 'warning', confirmButtonText: 'Quitar acceso' })).isConfirmed) return;
    try { toast('ok', (await accionCuenta(id, a, c.id)).mensaje ?? 'Listo.'); } catch (x) { toast('error', (x as Error).message); }
  };
  return (
    <section className="ck-card ck-lista" aria-label="Portal de la empresa">
      <div className="ck-lista__tools">
        <h2 className={`${SECCION_TITULO} min-w-0 flex-1 basis-56`}><Icono n="globe" /> Portal de la empresa</h2>
        <Boton variante="primary" icono="user-plus" onClick={() => setNuevo(true)}>Dar acceso</Boton>
      </div>
      {error ? <Vacio error icono="globe" titulo={String(error)} />
        : !l ? <div className="eco-esqueleto" aria-busy="true"><i /></div>
        : !l.length ? <Vacio icono="globe" titulo="Nadie entra al portal todavía"
            detalle="Dale acceso a la persona de RR. HH.: le llega un enlace al correo para ver la nómina, los certificados, las cotizaciones y las facturas." />
        : <Filas etiqueta="Cuentas del portal" cols="minmax(12rem, 1.6fr) minmax(9rem, 1fr) minmax(7rem, .8fr) 5.5rem" cabeceras={['Persona', 'Último acceso', 'Estado']}>
            {l.map((c) => (
              <div key={c.id} role="row" className="ck-fila">
                <div className="ck-fila__main ck-rec" role="cell"><span className="ck-rec__t">
                  <span className="ck-rec__name">{c.nombre}</span><span className="ck-rec__sub wrap-anywhere">{c.correo}</span></span></div>
                <Celda etiqueta="Último acceso"><span className="tabular-nums">{c.ultimo_acceso ? fecha(c.ultimo_acceso) : 'Nunca'}</span></Celda>
                <Celda etiqueta="Estado"><span className={`ck-tag${c.activo ? ' ck-tag--ok' : ''}`}>{c.activo ? 'Activa' : 'Desactivada'}</span></Celda>
                <div className="ck-fila__acts" role="cell">
                  {c.activo && <BotonIcono icono="send" etiqueta={`Enviar el enlace a ${c.nombre}`} onClick={() => void hacer(c, 'enlace')} />}
                  <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(x) => abrirMenu(x.currentTarget, [
                    c.activo && { ico: 'send', txt: 'Enviar el enlace', fn: () => void hacer(c, 'enlace') },
                    { ico: c.activo ? 'user-x' : 'user-check', txt: c.activo ? 'Desactivar' : 'Activar', fn: () => void hacer(c, c.activo ? 'desactivar' : 'activar') },
                    { ico: 'trash-2', txt: 'Quitar acceso', fn: () => void hacer(c, 'quitar'), danger: true },
                  ])} />
                </div>
              </div>))}
          </Filas>}
      <ModalCuenta id={id} abierto={nuevo} onCerrar={() => setNuevo(false)} />
    </section>
  );
}

function ModalCuenta({ id, abierto, onCerrar }: { id: number; abierto: boolean; onCerrar: () => void }) {
  const [nombre, setNombre] = useState(''), [correo, setCorreo] = useState(''), [error, setError] = useState(''), [ocupado, setOcupado] = useState(false);
  const cerrar = () => { setNombre(''); setCorreo(''); setError(''); onCerrar(); };
  const guardar = async () => {
    setError('');
    if (nombre.trim().length < 2) return setError('Escribe el nombre de la persona.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) return setError('Escribe un correo válido.');
    setOcupado(true);
    try { const r = await agregarCuenta(id, { nombre: nombre.trim(), correo: correo.trim() }); toast(r.enviado ? 'ok' : 'warn', r.mensaje); cerrar(); }
    catch (x) { setError((x as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={abierto} onCerrar={cerrar} icono="user-plus" titulo="Dar acceso al portal"
      subtitulo="Le llega un enlace al correo para entrar, sin contraseña. Puede pedir otro cuando quiera con su correo."
      pie={<><Boton onClick={cerrar}>Cancelar</Boton><Boton variante="primary" icono="send" ocupado={ocupado} onClick={() => void guardar()}>Dar acceso y enviar el enlace</Boton></>}>
      <form className="ck-apilado" noValidate onSubmit={(x) => { x.preventDefault(); void guardar(); }}>
        <label className="ck-field m-0"><span className="ck-label">Nombre</span>
          <input className="ck-input w-full" autoComplete="name" maxLength={120} required value={nombre} onChange={(x) => setNombre(x.target.value)} placeholder="Ana Pérez (RR. HH.)" /></label>
        <label className="ck-field m-0"><span className="ck-label">Correo</span>
          <input className="ck-input w-full" type="email" inputMode="email" autoComplete="email" maxLength={200} required value={correo} onChange={(x) => setCorreo(x.target.value)}
            placeholder="rrhh@empresa.com" /></label>
        {error && <p className={ERROR} role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
