import { useState } from 'react';
import type { TextosInforme, VersionPlantillaPacs } from '@ecovita/shared';
import { Boton, Modal, Vacio, confirmar, fecha, hace, toast } from '@/kit';
import { Skeleton } from '@/components/ui/skeleton';
import { useConsulta } from '@/lib/consulta';
import * as api from '../../api';
import { VistaPrevia } from '../../informe/VistaPrevia';

/**
 * inf-3b: las versiones de una plantilla (cómo estaba antes de cada cambio), con quién y cuándo. «Ver» abre el documento
 * con datos ficticios; «Restaurar» vuelve a esa versión y guarda antes la actual, así que nada se pierde.
 */
interface P { id: number; modalidad: string; tipo: string; sucio: boolean; onCerrar: () => void; alRestaurar: () => void }

export function Versiones({ id, modalidad, tipo, sucio, onCerrar, alRestaurar }: P) {
  const k = `/api/pacs/plantilla_versiones?id=${id}`;
  const { datos: d, error } = useConsulta(k, () => api.versionesPlantilla(id), { frescoMs: 0 });
  const [ver, setVer] = useState<VersionPlantillaPacs | null>(null), [ocupado, setOcupado] = useState(0);
  const restaurar = async (v: VersionPlantillaPacs) => {
    const r = await confirmar({ icon: 'question', title: `¿Restaurar la versión ${v.version}?`, confirmButtonText: 'Restaurar',
      html: `La plantilla vuelve a como estaba el ${fecha(v.fecha)}. La actual se guarda como otra versión.${sucio ? '<br><b>Los cambios sin guardar de esta pantalla se pierden.</b>' : ''}` });
    if (!r.isConfirmed) return;
    setOcupado(v.id);
    try { toast('ok', (await api.restaurarPlantilla(id, v.id)).msg); alRestaurar(); } catch (e) { toast('error', e instanceof Error ? e.message : String(e)); } finally { setOcupado(0); }
  };
  return (
    <Modal abierto onCerrar={onCerrar} icono="history" titulo="Versiones de la plantilla" subtitulo="Cómo estaba antes de cada cambio" tamano="lg">
      {error ? <Vacio error icono="circle-x" titulo="No se pudieron cargar las versiones" detalle={String(error)} />
        : !d ? <div className="grid gap-2" aria-busy="true"><Skeleton className="h-14" /><Skeleton className="h-14" /></div>
        : !d.versiones.length ? <Vacio icono="history" titulo="Todavía no hay versiones" detalle="Cada vez que guardes un cambio, la versión anterior queda aquí." />
        : <ul className="grid gap-2" aria-label="Versiones">{d.versiones.map((v) => (
          <li key={v.id} className="flex flex-wrap items-center gap-4 rounded-lg border border-border p-4">
            <div className="grid min-w-0 flex-1 gap-1">
              <span className="text-sm font-semibold">Versión {v.version} · {v.nombre}</span>
              <span className="text-xs text-muted-foreground" title={fecha(v.fecha)}>{hace(v.fecha)}{v.autor ? ` · ${v.autor}` : ''}{v.motivo ? ` · ${v.motivo}` : ''}</span>
            </div>
            <Boton variante="ghost" tamano="sm" icono="file-search" onClick={() => setVer(v)}>Ver</Boton>
            <Boton variante="soft" tamano="sm" icono="history" ocupado={ocupado === v.id} onClick={() => void restaurar(v)}>Restaurar</Boton>
          </li>))}</ul>}
      {ver && <VistaPrevia titulo={`Versión ${ver.version} · ${ver.nombre}`} subtitulo={`${fecha(ver.fecha)} · con datos ficticios`} onCerrar={() => setVer(null)}
        obtener={() => import('../../pdf/ejemplo').then((x) => x.docPlantilla(ver as TextosInforme, modalidad, tipo))} />}
    </Modal>
  );
}
