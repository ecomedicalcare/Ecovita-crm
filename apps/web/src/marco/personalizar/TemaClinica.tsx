import { useEffect, useState } from 'react';
import type { Preferencias } from '@ecovita/shared';
import { esSuperAdmin } from '@ecovita/shared';
import { Boton, Icono, confirmar, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { api } from '@/lib/api';
import { Muestras, Nota, Titulo } from './piezas';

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
    <section className="mt-5 flex flex-col gap-2.5 border-t border-border border-dashed pt-4">
      <Titulo>Tema de la clínica</Titulo>
      {tema === undefined ? <Nota>Cargando…</Nota> : tema ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg bg-muted p-3"><Muestras colores={mk(tema)} />
          <span className="flex min-w-40 flex-1 flex-col"><b className="text-sm">La clínica tiene un tema</b><small className="text-xs text-muted-foreground">Quien no personalizó nada lo ve al entrar.</small></span>
          <Boton variante="soft" onClick={() => { reemplazar(tema); toast('ok', 'Aplicaste el tema de la clínica.'); }}><Icono n="palette" /> Aplicar a mi usuario</Boton>
          {sa && <Boton variante="ghost" tamano="sm" onClick={() => void quitar()}>Quitar</Boton>}</div>
      ) : <Nota>La clínica todavía no tiene un tema{sa ? '.' : ': lo define el superadministrador.'}</Nota>}
      {sa && <Boton variante="primary" className="self-start" onClick={() => void guardar()}><Icono n="building-2" /> Guardar mi apariencia como tema de la clínica</Boton>}
    </section>
  );
}
