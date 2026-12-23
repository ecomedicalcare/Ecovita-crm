import { ponerMapaEnInforme, type LadoMapa, type MapaPacs, type RespMapaPacs } from '@ecovita/shared';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alternar, Boton, confirmar, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import * as api from '../api';
import { SeccionPacs } from '../comun/Bloques';
import * as m from './api';
import { Dibujo, Leyenda, type CapaMapa } from './Dibujo';
import { Etapas } from './Etapas';
import { PasoFav } from './Fistula';
import { PasoDiametros } from './Diametros';
import { PasoConclusion, PasoGim, PasoItb } from './Especiales';
import { Segmentos } from './Segmentos';
import { useMapa, type EstadoGuardado } from './useMapa';

/**
 * map-2a · el recorrido del mapa: etapas, vasos del paso con su tarjeta, y el dibujo con sus capas. «Pasar al informe»
 * escribe el bloque «Mapa vascular» en el borrador del informe con guardar_informe (mismas reglas y aviso de otra
 * pestaña). Atajos: N normal, ↑/↓ vaso anterior o siguiente, D/I lado.
 */
const LADO_ETQ: Record<LadoMapa, string> = { U: 'Únicos', D: 'Derecho', I: 'Izquierdo' };
const GUARDADO: Record<EstadoGuardado, string> = { listo: 'Guardado', cambios: 'Cambios sin guardar', guardando: 'Guardando…', error: 'No se pudo guardar', conflicto: 'Otra pestaña lo cambió: recarga' };

interface Props { estudioId: number; mapa: MapaPacs; editable: boolean; r: RespMapaPacs; puedeCorregir: boolean; recargar: () => void }

export function Recorrido({ estudioId, mapa, editable, r, puedeCorregir, recargar }: Props) {
  const mp = useMapa(estudioId, mapa, editable), nav = useNavigate();
  const [capa, setCapa] = useState<CapaMapa>('ambos'), [pasando, setPasando] = useState(false);
  const { paso } = mp, conVasos = paso.segmentos.length > 0, ambos = mp.datos.sistemas.length === 2;
  /** Los lados de la etapa actual (en el abdomen una etapa puede tener únicos, derecho e izquierdo). */
  const ladosEtapa = mp.pasos.filter((p) => p.etapa === paso.etapa).map((p) => p.lado);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.ctrlKey || e.metaKey || e.altKey || t?.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return;
      const lista = paso.segmentos, i = mp.elegido ? lista.indexOf(mp.elegido) : -1;
      if (e.key === 'ArrowDown' && lista.length > 1) { e.preventDefault(); mp.setElegido(lista[Math.min(lista.length - 1, i + 1)] ?? null); }
      else if (e.key === 'ArrowUp' && lista.length > 1) { e.preventDefault(); mp.setElegido(lista[Math.max(0, i - 1)] ?? null); }
      else if ((e.key === 'n' || e.key === 'N') && mp.elegido && i >= 0) { mp.marcarNormal(mp.elegido, paso.lado); mp.setElegido(lista[i + 1] ?? null); }
      else if (e.key === 'd' || e.key === 'D') mp.irLado('D');
      else if (e.key === 'i' || e.key === 'I') mp.irLado('I');
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [mp, paso]);

  const pasar = async () => {
    setPasando(true);
    try {
      if (!(await mp.guardar(true))) return;
      const inf = (await api.datosInforme(api.claveInforme(estudioId))).informe;
      if (inf?.estado === 'final') { toast('error', 'El informe ya está firmado. Corrígelo antes de pasar el mapa.'); return; }
      const t = ponerMapaEnInforme({ tecnica: inf?.tecnica ?? '', hallazgos: inf?.hallazgos ?? '', conclusion: inf?.conclusion ?? '', recomendaciones: inf?.recomendaciones ?? '' }, mp.datos);
      await api.guardarInforme({ estudio_id: estudioId, medico_firmante_id: inf?.firmante_id ?? null, plantilla_id: inf?.plantilla_id ?? null, finalizar: false, base: inf?.base, ...t });
      api.refrescar();
      const c = await confirmar({ title: 'Mapa pasado al informe', icon: 'success', text: 'El bloque «Mapa vascular» quedó en los hallazgos y la conclusión del mapa sale junto al dibujo. La impresión diagnóstica la escribes tú.',
        confirmButtonText: 'Abrir el informe', cancelButtonText: 'Seguir en el mapa' });
      if (c.isConfirmed) nav(api.rutas.informe(estudioId));
    } catch (e) { toast('error', (e as Error).message); } finally { setPasando(false); }
  };

  const corregir = async () => {
    const c = await confirmar({ title: '¿Corregir el mapa firmado?', icon: 'question', input: 'text', inputLabel: 'Motivo de la corrección', confirmButtonText: 'Crear versión',
      text: 'Se crea la versión siguiente a partir de esta. La firmada queda guardada como estaba.', inputValidator: (v) => (v.trim().length < 5 ? 'Escribe el motivo (5 letras o más).' : null) });
    if (!c.isConfirmed) return;
    try { const x = await m.versionMapa(estudioId, String(c.value ?? '')); toast('ok', x.msg); recargar(); } catch (e) { toast('error', (e as Error).message); }
  };

  return (
    <>
      {mapa.congelado && (
        <Aviso tono="info" icono="lock" titulo="El mapa se firmó con el informe"
          accion={puedeCorregir && !r.informeFirmado ? <Boton variante="soft" tamano="sm" icono="pencil" onClick={() => void corregir()}>Corregir el mapa</Boton> : undefined}>
          {r.informeFirmado ? 'Para corregirlo, primero corrige el informe; luego crea una versión nueva del mapa con su motivo.' : 'El informe se está corrigiendo: crea una versión nueva del mapa con su motivo.'}
        </Aviso>
      )}
      <Etapas mp={mp} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <SeccionPacs titulo={paso.t} icono="list-checks"
          extra={ladosEtapa.length > 1 ? <Alternar etiqueta="Lado" valor={paso.lado} onCambiar={(v) => mp.irLado(v as LadoMapa)} opciones={ladosEtapa.map((l) => ({ valor: l, etiqueta: LADO_ETQ[l] }))} /> : undefined}>
          {conVasos ? <Segmentos mp={mp} /> : paso.etapa.endsWith('-itb') ? <PasoItb mp={mp} /> : paso.etapa.endsWith('-gim') ? <PasoGim mp={mp} /> : paso.etapa.endsWith('-fav') ? <PasoFav mp={mp} /> : paso.etapa.endsWith('-dia') ? <PasoDiametros mp={mp} /> : <PasoConclusion mp={mp} />}
          <div className="flex flex-wrap items-center gap-2">
            {conVasos && editable && <Boton variante="ghost" tamano="sm" icono="check-check" onClick={mp.restoNormal}>Resto de la etapa normal</Boton>}
            <span className="ml-auto flex gap-2">
              <Boton variante="ghost" tamano="sm" icono="chevron-left" disabled={mp.iPaso === 0} onClick={() => mp.irPaso(mp.iPaso - 1)}>Anterior</Boton>
              <Boton variante="soft" tamano="sm" icono="chevron-right" disabled={mp.iPaso >= mp.pasos.length - 1} onClick={() => mp.irPaso(mp.iPaso + 1)}>Siguiente</Boton>
            </span>
          </div>
          <p className="m-0 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span><kbd>N</kbd> normal</span><span><kbd>↑</kbd> <kbd>↓</kbd> vaso</span><span><kbd>D</kbd>/<kbd>I</kbd> lado</span><span>Lo que no se marque sale como normal</span>
          </p>
        </SeccionPacs>
        <SeccionPacs titulo="Dibujo" icono="route" className="max-lg:order-first" extra={<span className="text-xs font-normal text-muted-foreground" role="status">{editable ? GUARDADO[mp.guardado] : 'Solo lectura'}</span>}>
          <div className="flex flex-wrap items-center gap-2">
            {ambos && <Alternar etiqueta="Capas del dibujo" valor={capa} onCambiar={(v) => setCapa(v as CapaMapa)}
              opciones={[{ valor: 'arterial', etiqueta: 'Arterial' }, { valor: 'venoso', etiqueta: 'Venoso' }, { valor: 'ambos', etiqueta: 'Ambos' }]} />}
            {editable && <Boton variante="primary" icono="file-input" className="ml-auto" ocupado={pasando} onClick={() => void pasar()}>Pasar al informe</Boton>}
          </div>
          <Dibujo datos={mp.datos} capa={capa} elegido={mp.elegido && !mp.elegido.startsWith('perf:') ? { seg: mp.elegido, lado: paso.lado } : null}
            onElegir={(seg, lado) => mp.elegirVaso(seg, lado)} />
          <Leyenda datos={mp.datos} />
        </SeccionPacs>
      </div>
    </>
  );
}
