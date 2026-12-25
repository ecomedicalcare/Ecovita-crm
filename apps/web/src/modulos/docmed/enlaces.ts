import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { MedVademecum, OpcionesDocs } from '@ecovita/shared';
import { toast } from '@/kit';
import { documento, prellenar } from './api';
import type { PedidoEmitir } from './emitir/ModalEmitir';
import type { Med } from './emitir/estado';

/**
 * Enlaces de indicaciones.php: ?modo=ver&id=ID (abre el expediente de su paciente), ?nueva=receta|1 con ?pid
 * (paciente puesto), ?med=ID («Recetar» desde el Vademécum), ?hc_consulta=ID (diagnóstico y medicamentos de la
 * consulta) y ?hc=HC (receta con la medicación activa). ?pid solo abre el expediente. Se limpian al usarse.
 */
export const desdeVademecum = (m: MedVademecum): Partial<Med> => ({ vademecum_id: m.id || null, nombre_medicamento: m.nombre_comercial, principio_activo: m.principio_activo ?? '',
  concentracion: m.concentracion ?? '', forma_farmaceutica: m.forma_farmaceutica ?? '', es_controlado: m.es_controlado, dosis_usual: m.dosis_usual ?? '', via_administracion: m.via_usual || 'oral',
  frecuencia: m.frecuencia_usual ?? '', duracion: m.duracion_usual ?? '', dosis: m.id ? '' : m.dosis_usual ?? '' });

export function useEnlacesDocs(ambito: string, op: OpcionesDocs | null | undefined, setPedido: (p: PedidoEmitir) => void, setPid: (p: number) => void, tipo?: string) {
  const [sp, setSp] = useSearchParams();
  const ir = useNavigate();
  useEffect(() => {
    if (!op) return;
    const quitar = (...k: string[]) => { k.forEach((x) => sp.delete(x)); setSp(sp, { replace: true }); };
    const id = Number(sp.get('id')) || 0;
    if (sp.get('modo') === 'ver' && id) {
      void documento(id).then((d) => { // una orden abierta desde Recetas (o al revés) va a su pantalla
        const a = op.tipos.find((t) => t.clave === d.tipo)?.ambito;
        if (a && a !== ambito) ir(`/${a}?pid=${d.paciente_id}`, { replace: true }); else setPid(d.paciente_id);
      }).catch(() => toast('warn', 'No se encontró ese documento.'));
      return quitar('modo', 'id');
    }
    const n = sp.get('nueva');
    if (!n || !op.perm.crear) return;
    const extra = ['pid', 'med', 'hc_consulta', 'hc'].filter((k) => Number(sp.get(k)) > 0);
    const q = new URLSearchParams(extra.map((k) => [k, sp.get(k)!])).toString();
    const base: PedidoEmitir = { modo: n === 'receta' || Number(sp.get('med')) > 0 ? 'receta' : 'indicacion', tipo };
    quitar('nueva', 'med', 'hc_consulta', 'hc');
    if (!extra.length) return setPedido(base);
    void prellenar(q).then((r) => setPedido({ ...base, pac: r.paciente ?? undefined, dx: r.dx ?? undefined, meds: base.modo === 'receta' ? r.meds.map(desdeVademecum) : [] }))
      .catch((e: Error) => { toast('warn', e.message); setPedido(base); });
  }, [op, sp.get('nueva'), sp.get('modo')]); // eslint-disable-line react-hooks/exhaustive-deps
}
