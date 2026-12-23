import { ESTADOS_ARTERIAL, ESTADOS_VENOSO, ESTADO_MAPA, LIMITES_HALLAZGO, esSuperficial, propuestaHallazgo, segmentoMapa, type HallazgoMapa, type LadoMapa } from '@ecovita/shared';
import { Alternar, Boton, Campo, Seleccion, confirmar } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { Aviso } from '@/components/ecognia/Bloques';
import type { Mapa } from './useMapa';

/**
 * map-2a · tarjeta del vaso elegido (maqueta map-0): el estado con un toque, solo las medidas que ese estado pide, y lo
 * que propone el sistema con su criterio. El médico decide: si no está de acuerdo escribe su grado (P0).
 */
type Num = 'reflujo_s' | 'diametro_mm' | 'altura_cm' | 'vps' | 'vps_previa' | 'vdf' | 'vps_acc' | 'vps_ao' | 'ir';
const ETQ: Record<Num, string> = { reflujo_s: 'Tiempo de reflujo (s)', diametro_mm: 'Diámetro (mm)', altura_cm: 'Altura desde la planta (cm)', vps: 'VPS (cm/s)', vps_previa: 'VPS previa (cm/s)', vdf: 'VDF (cm/s)', vps_acc: 'VPS carótida común (cm/s)',
  vps_ao: 'VPS de la aorta (cm/s)', ir: 'IR intrarrenal' };

function medidas(h: HallazgoMapa, multiple: boolean, arterial: boolean, carotida: boolean, abd?: string): Num[] {
  // map-5 · abdomen: lo que pide cada criterio
  if (abd === 'renal' && (h.estado === 'estenosis' || h.estado === 'placa')) return ['vps', 'vps_ao', 'ir'];
  if ((abd === 'tc' || abd === 'ams') && h.estado === 'estenosis') return ['vps'];
  if (abd === 'porta' && !h.estado.startsWith('trombosis')) return ['diametro_mm', 'vps'];
  if (abd === 'gonadal' && h.estado === 'reflujo') return ['reflujo_s', 'diametro_mm'];
  if (carotida && (h.estado === 'estenosis' || h.estado === 'placa')) return ['vps', 'vdf', 'vps_acc']; // SRU 2003 (map-3)
  if (multiple) return ['altura_cm', 'reflujo_s', 'diametro_mm'];
  if (!arterial) return h.estado === 'reflujo' ? ['reflujo_s', 'diametro_mm'] : h.estado === 'trombosis_aguda' || h.estado === 'trombosis_cronica' ? ['diametro_mm'] : [];
  return h.estado === 'estenosis' ? ['vps', 'vps_previa'] : h.estado === 'aneurisma' ? ['diametro_mm'] : h.estado === 'placa' ? ['vps'] : [];
}

export function Tarjeta({ mp, seg, lado, hallazgoId }: { mp: Mapa; seg: string; lado: LadoMapa; hallazgoId?: string }) {
  const s = segmentoMapa(seg);
  if (!s) return null;
  const h = hallazgoId ? mp.datos.hallazgos.find((x) => x.id === hallazgoId) : mp.hallazgo(seg, lado);
  const normal = !h && mp.datos.normales.includes(`${seg}|${lado}`);
  const estados = (s.sistema === 'venoso' ? ESTADOS_VENOSO : ESTADOS_ARTERIAL).filter((e) => !(s.multiple && e !== 'reflujo' && e !== 'normal') && (e !== 'flujo_alterado' || s.flujo));
  const poner = (c: Partial<HallazgoMapa>) => h && mp.ponerHallazgo({ ...h, ...c });
  const num = (k: Num) => (
    <Campo key={k} etiqueta={ETQ[k]} type="number" inputMode="decimal" min={0} max={LIMITES_HALLAZGO[k]} step="any" disabled={!mp.editable}
      value={h?.[k] ?? ''} onChange={(e) => poner({ [k]: e.target.value === '' ? null : Math.min(LIMITES_HALLAZGO[k], Math.max(0, Number(e.target.value))) })} />
  );
  const prop = h ? propuestaHallazgo(h) : null;
  return (
    <div className="grid gap-4 rounded-lg border border-border bg-muted/40 p-4" aria-label={`Hallazgo de ${s.t}`}>
      {!s.multiple && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Estado del vaso">
          {estados.map((e) => (
            <Chip key={e} className="pointer-coarse:h-12" seleccionado={e === 'normal' ? normal : h?.estado === e} disabled={!mp.editable} aria-pressed={e === 'normal' ? normal : h?.estado === e}
              onClick={() => mp.marcarEstado(seg, lado, e)}>{ESTADO_MAPA[e]}</Chip>
          ))}
        </div>
      )}
      {h && (
        <>
          {(() => {
            const ks = medidas(h, !!s.multiple, s.sistema === 'arterial', !!s.carotida, s.abd);
            return ks.length ? <div className="grid gap-4 sm:grid-cols-3">{ks.map(num)}</div> : null;
          })()}
          {h.estado === 'trombosis_aguda' && (
            <Alternar etiqueta="Extensión" valor={h.extension ?? ''} onCambiar={(v) => poner({ extension: v as 'parcial' | 'total' })}
              opciones={[{ valor: 'parcial', etiqueta: 'Parcial' }, { valor: 'total', etiqueta: 'Oclusiva' }]} />
          )}
          {h.estado === 'tratada' && (
            <Seleccion etiqueta="Tratamiento" valor={h.tratamiento ?? ''} onCambiar={(v) => poner({ tratamiento: (v || undefined) as HallazgoMapa['tratamiento'] })}
              opciones={[{ valor: '', etiqueta: 'Sin indicar' }, { valor: 'ablacion', etiqueta: 'Ablación' }, { valor: 'cirugia', etiqueta: 'Cirugía' }, { valor: 'escleroterapia', etiqueta: 'Escleroterapia' }]} />
          )}
          {s.sistema === 'venoso' && (s.flujo || s.onda) && (
            <div className="grid gap-4 sm:grid-cols-2">
              {s.flujo && (
                <Seleccion etiqueta="Sentido del flujo" valor={h.flujo ?? ''} onCambiar={(v) => poner({ flujo: (v || undefined) as HallazgoMapa['flujo'] })}
                  opciones={[{ valor: '', etiqueta: 'Sin indicar' }, { valor: 'anterogrado', etiqueta: 'Hepatópeto' }, { valor: 'bidireccional', etiqueta: 'Bidireccional' }, { valor: 'retrogrado', etiqueta: 'Hepatófugo' }, { valor: 'ausente', etiqueta: 'Ausente' }]} />
              )}
              {s.onda && (
                <Seleccion etiqueta="Onda" valor={h.onda ?? ''} onCambiar={(v) => poner({ onda: (v || undefined) as HallazgoMapa['onda'] })}
                  opciones={[{ valor: '', etiqueta: 'Sin indicar' }, { valor: 'trifasica', etiqueta: 'Trifásica' }, { valor: 'bifasica', etiqueta: 'Bifásica' }, { valor: 'monofasica', etiqueta: 'Monofásica' }]} />
              )}
            </div>
          )}
          {s.sistema === 'arterial' && h.estado !== 'oclusion' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Seleccion etiqueta="Onda" valor={h.onda ?? ''} onCambiar={(v) => poner({ onda: (v || undefined) as HallazgoMapa['onda'] })}
                opciones={[{ valor: '', etiqueta: 'Sin indicar' }, { valor: 'trifasica', etiqueta: 'Trifásica' }, { valor: 'bifasica', etiqueta: 'Bifásica' }, { valor: 'monofasica', etiqueta: 'Monofásica' }]} />
              {s.flujo && (
                <Seleccion etiqueta="Sentido del flujo" valor={h.flujo ?? ''} onCambiar={(v) => poner({ flujo: (v || undefined) as HallazgoMapa['flujo'] })}
                  opciones={[{ valor: '', etiqueta: 'Sin indicar' }, { valor: 'anterogrado', etiqueta: 'Anterógrado' }, { valor: 'bidireccional', etiqueta: 'Bidireccional' }, { valor: 'retrogrado', etiqueta: 'Retrógrado' }, { valor: 'ausente', etiqueta: 'Ausente' }]} />
              )}
              {h.estado === 'placa' && (
                <Seleccion etiqueta="Placa" valor={h.placa ?? ''} onCambiar={(v) => poner({ placa: (v || undefined) as HallazgoMapa['placa'] })}
                  opciones={[{ valor: '', etiqueta: 'Sin indicar' }, { valor: 'calcificada', etiqueta: 'Calcificada' }, { valor: 'fibrosa', etiqueta: 'Fibrosa' }, { valor: 'mixta', etiqueta: 'Mixta' }, { valor: 'blanda', etiqueta: 'Blanda' }, { valor: 'ulcerada', etiqueta: 'Ulcerada' }]} />
              )}
            </div>
          )}
          {esSuperficial(s.etapa) && (
            <Alternar etiqueta="Trayecto" valor={h.tortuosa ? 'si' : 'no'} onCambiar={(v) => poner({ tortuosa: v === 'si' || undefined })}
              opciones={[{ valor: 'no', etiqueta: 'Recto' }, { valor: 'si', etiqueta: 'Tortuoso (várices)' }]} />
          )}
          {prop && (
            <Aviso tono={prop.grado === 'normal' ? 'info' : 'peligro'} icono={prop.grado === 'normal' ? 'info' : 'triangle-alert'} titulo={`El sistema propone: ${prop.texto}`}>
              {prop.criterio}. Si no estás de acuerdo, escribe tu grado abajo.
            </Aviso>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Tu grado (si no estás de acuerdo)" maxLength={40} disabled={!mp.editable} value={h.grado ?? ''} onChange={(e) => poner({ grado: e.target.value || undefined })} />
            <Campo etiqueta="Nota" maxLength={300} disabled={!mp.editable} value={h.nota ?? ''} onChange={(e) => poner({ nota: e.target.value || undefined })} />
          </div>
          {s.multiple && mp.editable && (
            <div><Boton variante="danger-ghost" tamano="sm" icono="trash-2" onClick={async () => {
              const c = await confirmar({ title: '¿Quitar la perforante?', text: 'Se borran sus medidas.', icon: 'warning', confirmButtonText: 'Quitar' });
              if (c.isConfirmed) { mp.quitarHallazgo(h.id); mp.setElegido(null); }
            }}>Quitar perforante</Boton></div>
          )}
        </>
      )}
    </div>
  );
}
