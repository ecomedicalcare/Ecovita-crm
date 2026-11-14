import type { DatosPerfil } from '@ecovita/shared';
import { Contador, Icono } from '@/kit';
import { etiquetaRol } from '@/marco/catalogo';
import { fecha, fechaHora } from './formato';
import { TarjetaMedico } from './TarjetaMedico';

/** Pestaña Resumen (tab-summary): totales de actividad y los datos de la cuenta. */
export function Resumen({ d, irA, deOtro }: { d: DatosPerfil; irA: (tab: string) => void; deOtro?: boolean }) {
  const u = d.usuario;
  const s = d.seguridad;
  const tarjetas: [string, string, number, string][] = [
    ['activity', 'Acciones registradas', d.stats.acciones, 'En todo el historial'],
    ['calendar-check', 'Acciones hoy', d.stats.hoy, 'Desde las 12:00 a. m.'],
    ['monitor-smartphone', 'Sesiones abiertas', d.stats.sesiones, 'En este y otros dispositivos'],
  ];
  const datos: [string, string][] = [
    ['Usuario', `@${u.username}`],
    ['Correo', u.email],
    ['Teléfono', u.telefono || '—'],
    ['Rol', etiquetaRol(u.rol)],
    ['Miembro desde', fecha(u.creado)],
    ['Último acceso', fechaHora(u.ultimoAcceso)],
    ['Verificación en dos pasos', s.dosPasos ? 'Activa' : 'Inactiva'],
    ['Cuenta de Google', u.google ? 'Vinculada' : 'No vinculada'],
  ];
  return (
    <div className="eco-pf-pila">
      <div className="ck-grid ck-grid--3 eco-pf-kpis">
        {tarjetas.map(([ico, titulo, n, nota]) => (
          <div className="ck-card eco-pf-kpi" key={titulo}>
            <span className="ck-lbl">
              <Icono n={ico} /> {titulo}
            </span>
            <b className="eco-pf-kpi__n">
              <Contador valor={n} />
            </b>
            <span className="ck-hint">{nota}</span>
          </div>
        ))}
      </div>
      <section className="ck-card eco-pf-caja">
        <div className="eco-pf-caja__head">
          <h3>Datos de la cuenta</h3>
          <button type="button" className="ck-btn ck-btn--soft ck-btn--sm" onClick={() => irA('datos')}>
            <Icono n="pencil" /> Editar
          </button>
        </div>
        <dl className="eco-pf-dl">
          {datos.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>
      {d.medico !== undefined && <TarjetaMedico d={d} deOtro={deOtro} />}
    </div>
  );
}
