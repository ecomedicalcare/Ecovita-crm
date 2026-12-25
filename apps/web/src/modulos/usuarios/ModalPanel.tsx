import { useEffect, useState } from 'react';
import { PERFILES_DASH, PERMISOS_BLOQUE_DASH, PERMISOS_TARJETA_MEDICO, TARJETAS_MEDICO, tienePermiso, type ModuloDashId, type PanelUsuarioDash, type PerfilDash, type PermisoPedido } from '@ecovita/shared';
import { Boton, Icono, Interruptor, Modal, toast } from '@/kit';
import * as api from './api';
import { filaPanel, LISTA_PANEL, NOTA_PANEL, PIE_PANEL } from '../inicio/clases';

/**
 * Gestionar usuario › «Panel principal» (Dashboard dash-5, plan §3):
 * 1. Vista del panel: automática según su rol o una fija.
 * 2. Qué verá: vista previa de solo lectura de cada tarjeta, con ✔ o 🔒 y el permiso que falta. Los datos los deciden los
 *    permisos, nunca la vista.
 * 3. Si puede personalizar su panel. 4. Restablecer su panel. Todo queda en la bitácora.
 */
const TARJETAS: [string, string, 'agenda' | 'finanzas' | ModuloDashId][] = [
  ['Agenda, Hoy y mapa de calor', 'calendar-days', 'agenda'], ['Dinero: flujo, métodos y ticket', 'coins', 'finanzas'],
  ['Pacientes', 'users', 'pacientes'], ['Médicos', 'stethoscope', 'medicos'], ['PACS', 'monitor', 'pacs'], ['Historia clínica', 'heart-pulse', 'historia'],
  ['Evaluación médica', 'clipboard-list', 'evaluacion'], ['Notas de evolución', 'file-pen-line', 'notas'], ['Certificados', 'badge-check', 'certificados'],
  ['Recetas e indicaciones', 'pill', 'recetas'], ['Documentos médico-legales', 'scroll-text', 'documentos'], ['Empresas', 'building-2', 'empresas'],
  ['ARS · seguros', 'shield-check', 'ars'], ['Ventas y facturación', 'receipt', 'ventas'], ['Compras', 'shopping-cart', 'compras'],
  ['Inventario médico', 'warehouse', 'inventario'], ['Contabilidad', 'calculator', 'contabilidad'], ['Ítems (catálogo)', 'package', 'items'], ['Tareas', 'list-checks', 'tareas'],
];
const NOMBRE = (p: string) => p.replace(/^puede_/, '').replace(/_/g, ' ').replace(/^ver /, 'Ver ');

export function ModalPanel({ u, onCerrar }: { u: { id: number; nombre: string } | null; onCerrar: () => void }) {
  const [d, setD] = useState<PanelUsuarioDash | null>(null), [ocupado, setOcupado] = useState(false);
  const [vista, setVista] = useState<PerfilDash | ''>(''), [personalizar, setPersonalizar] = useState(true);
  useEffect(() => {
    setD(null);
    if (!u) return;
    // Si se cierra o se abre otro usuario antes de que llegue la respuesta, se descarta (no se mezclan sus datos).
    let vivo = true;
    api.panel(u.id).then((x) => { if (!vivo) return; setD(x); setVista(x.vista ?? ''); setPersonalizar(x.personalizar); })
      .catch(() => { if (vivo) toast('error', 'No se pudo cargar su panel.'); });
    return () => { vivo = false; };
  }, [u]);
  const tiene = (ps: readonly PermisoPedido[]) => !!d && ps.some((p) => tienePermiso(d.permisos, d.rol, p));
  // El panel del médico trae sus propias seis tarjetas (con-5)
  const lista: [string, string, string, readonly PermisoPedido[]][] = (vista || d?.automatica) === 'medico'
    ? TARJETAS_MEDICO.map(([k, t, ico]) => [t, ico, k, PERMISOS_TARJETA_MEDICO[k]]) : TARJETAS.map(([t, ico, b]) => [t, ico, b, PERMISOS_BLOQUE_DASH[b]]);
  const ven = lista.filter(([, , , ps]) => tiene(ps)).length;
  const guardar = async (cuerpo: Parameters<typeof api.guardarPanel>[1], msg: string) => {
    if (!u) return;
    setOcupado(true);
    try { setD(await api.guardarPanel(u.id, cuerpo)); toast('ok', msg); } catch { toast('error', 'No se pudo guardar.'); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={!!u} onCerrar={onCerrar} titulo="Panel principal" subtitulo={u?.nombre ? `Qué ve ${u.nombre} al entrar a Ecognia` : undefined} icono="layout-dashboard"
      pie={<Boton variante="primary" icono="check" disabled={!d || ocupado} onClick={() => void guardar({ vista: vista || null, personalizar }, 'Panel guardado.')}>Guardar</Boton>}>
      {!d ? <p className="ck-sub" role="status">Cargando…</p> : (
        <div className="ck-apilado">
          <label className="ck-field">
            <span className="ck-label">Vista del panel</span>
            <select className="ck-select" value={vista} onChange={(e) => setVista(e.target.value as PerfilDash | '')}>
              <option value="">Automática según su rol ({PERFILES_DASH[d.automatica].nombre})</option>
              {(Object.keys(PERFILES_DASH) as PerfilDash[]).map((p) => <option key={p} value={p}>{PERFILES_DASH[p].nombre}</option>)}
            </select>
          </label>
          <div>
            <span className="ck-label">Qué verá · {d.rol === 'superadmin' ? 'todas las tarjetas (superadministrador)' : `${ven} de ${lista.length} tarjetas`}</span>
            <ul className={LISTA_PANEL}>
              {lista.map(([t, ico, b, ps]) => {
                const si = tiene(ps);
                return (
                  <li key={b} className={filaPanel(si)}>
                    <Icono n={ico} /><span>{t}</span>
                    {si ? <em><Icono n="check" />La ve</em> : <em><Icono n="lock" />Falta «{NOMBRE(ps[0]!)}»</em>}
                  </li>
                );
              })}
            </ul>
            <small className={NOTA_PANEL}>Los datos los deciden los permisos, nunca la vista. Para que vea una tarjeta, dale su permiso en «Permisos».</small>
          </div>
          <Interruptor etiqueta="Puede personalizar su panel (ocultar, ordenar y fijar tarjetas)" checked={personalizar} onChange={(e) => setPersonalizar(e.target.checked)} />
          <div className={PIE_PANEL}>
            <Boton variante="ghost" icono="rotate-ccw" disabled={ocupado} onClick={() => void guardar({ restablecer: true }, 'Su panel volvió a la vista del perfil.')}>Restablecer su panel</Boton>
            <small>Quita sus tarjetas ocultas, ordenadas o fijadas. Queda en la bitácora.</small>
          </div>
        </div>
      )}
    </Modal>
  );
}
