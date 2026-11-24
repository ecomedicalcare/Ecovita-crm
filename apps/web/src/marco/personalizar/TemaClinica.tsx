import { useEffect, useState } from 'react';
import type { Preferencias } from '@ecovita/shared';
import { esSuperAdmin } from '@ecovita/shared';
import { Icono, confirmar, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { api } from '@/lib/api';

/**
 * Tema de la clínica (alcance aprobado por Carlos): el superadministrador guarda su apariencia como la de la clínica; quien
 * no personalizó nada la recibe al entrar y cualquiera puede aplicarla a su usuario con un toque.
 */
export function TemaClinica({ prefs, reemplazar }: { prefs: Preferencias; reemplazar: (p: Preferencias) => void }) {
  const { usuario } = useAuth(), sa = esSuperAdmin(usuario?.rol);
  const [tema, setTema] = useState<Preferencias | null | undefined>(undefined);
  useEffect(() => { void api<{ tema: Preferencias | null }>('/api/preferencias/tema-clinica', { cache: 'no-store' }).then((r) => setTema(r.tema)).catch(() => setTema(null)); }, []);
  const guardar = async () => {
    if (!(await confirmar({ title: '¿Guardar tu apariencia como tema de la clínica?', text: 'Lo recibirán quienes todavía no personalizaron nada, y todos podrán aplicarlo.', confirmButtonText: 'Guardar' })).isConfirmed) return;
    try { const r = await api<{ tema: Preferencias }>('/api/preferencias/tema-clinica', { method: 'PUT', body: JSON.stringify({ prefs: prefs }) }); setTema(r.tema); toast('ok', 'Tema de la clínica guardado.'); }
    catch (e) { toast('error', (e as Error).message); }
  };
  const quitar = async () => {
    try { await api('/api/preferencias/tema-clinica', { method: 'DELETE' }); setTema(null); toast('ok', 'Tema de la clínica quitado.'); } catch (e) { toast('error', (e as Error).message); }
  };
  const mk = (t: Preferencias) => [t.colores.sbBg ?? '#ffffff', t.colores.sbActivo ?? '#1a66d6', t.colores.hdBg ?? '#ffffff', t.colores.bg ?? '#f1f5f9'];
  return (
    <section className="pz-clinica">
      <h6>Tema de la clínica</h6>
      {tema === undefined ? <span className="pz-nota">Cargando…</span> : tema ? (
        <div className="pz-clinica__c"><span className="pz-op__sw">{mk(tema).map((c, i) => <i key={i} style={{ background: c }} />)}</span>
          <span><b>La clínica tiene un tema</b><small>Quien no personalizó nada lo ve al entrar.</small></span>
          <button type="button" className="pz-btn" onClick={() => { reemplazar(tema); toast('ok', 'Aplicaste el tema de la clínica.'); }}><Icono n="palette" /> Aplicar a mi usuario</button>
          {sa && <button type="button" className="pz-link" onClick={() => void quitar()}>Quitar</button>}</div>
      ) : <span className="pz-nota">La clínica todavía no tiene un tema{sa ? '.' : ': lo define el superadministrador.'}</span>}
      {sa && <button type="button" className="pz-btn is-prim" onClick={() => void guardar()}><Icono n="building-2" /> Guardar mi apariencia como tema de la clínica</button>}
    </section>
  );
}
