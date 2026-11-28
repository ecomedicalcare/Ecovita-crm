import { useState } from 'react';
import { Boton, Icono, Interruptor } from '@/kit';
import { PERFILES, TARJETAS } from './datos';

/**
 * Boceto de la sección nueva «Panel principal» del modal de Gestionar usuario (plan §3): vista del panel, vista previa
 * de solo lectura con lo que le dan sus permisos (✔ / 🔒 con el permiso que falta), «Puede personalizar su panel» y
 * «Restablecer su panel». Usuario de ejemplo: una recepcionista ficticia (sin Finanzas, PACS ni Contabilidad).
 */
const TIENE = new Set(['puede_ver_citas', 'puede_ver_certificados', 'puede_ver_tareas', 'puede_ver_graficos']);
const NOMBRE: Record<string, string> = {
  puede_ver_citas: 'Ver citas', puede_ver_finanzas: 'Ver finanzas', puede_ver_estadisticas: 'Ver estadísticas', puede_ver_pacs: 'Ver PACS',
  puede_ver_inventario: 'Ver inventario', puede_ver_certificados: 'Ver certificados', puede_ver_tareas: 'Ver tareas',
  puede_ver_contabilidad: 'Ver contabilidad', puede_ver_graficos: 'Ver gráficos',
};

export function PanelUsuario() {
  const [vista, setVista] = useState('auto');
  const [personaliza, setPersonaliza] = useState(true);
  const ven = TARJETAS.filter((t) => TIENE.has(t.permiso)).length;
  return (
    <div className="bd-pu">
      <p className="bd-pu__quien"><Icono n="user-cog" />Gestionar usuario · <b>Recepción de prueba</b> · rol asistente</p>
      <section className="ck-card bd-pu__sec" aria-labelledby="bd-pu-t">
        <header className="bd-tarjeta__cab">
          <span className="bd-tarjeta__ico"><Icono n="layout-dashboard" /></span>
          <div className="bd-tarjeta__tit"><h3 id="bd-pu-t">Panel principal</h3><p>Qué ve esta persona al entrar a Ecognia</p></div>
        </header>
        <div className="bd-pu__cuerpo ck-apilado">
          <label className="ck-field">
            <span className="ck-label">Vista del panel</span>
            <select className="ck-select" value={vista} onChange={(e) => setVista(e.target.value)}>
              <option value="auto">Automática según el rol (Recepción)</option>
              {PERFILES.map((p) => <option key={p.valor} value={p.valor}>{p.etiqueta}</option>)}
            </select>
          </label>
          <div>
            <span className="ck-label">Qué verá · {ven} de {TARJETAS.length} tarjetas</span>
            <ul className="bd-pu__lista">
              {TARJETAS.map((t) => {
                const si = TIENE.has(t.permiso);
                return (
                  <li key={t.t} className={si ? 'is-si' : 'is-no'}>
                    <Icono n={t.icono} />
                    <span>{t.t}</span>
                    {si ? <em><Icono n="check" />La ve</em> : <em><Icono n="lock" />Falta «{NOMBRE[t.permiso]}»</em>}
                  </li>
                );
              })}
            </ul>
            <small className="bd-pu__nota">Los datos los deciden los permisos, nunca la vista. Para que vea una tarjeta, dale su permiso en la sección Permisos.</small>
          </div>
          <Interruptor etiqueta="Puede personalizar su panel (ocultar, ordenar y fijar tarjetas)" checked={personaliza} onChange={(e) => setPersonaliza(e.target.checked)} />
          <div className="bd-pu__pie">
            <Boton variante="ghost" icono="rotate-ccw">Restablecer su panel</Boton>
            <small>Vuelve a la vista del perfil y queda en la bitácora.</small>
          </div>
        </div>
      </section>
    </div>
  );
}
