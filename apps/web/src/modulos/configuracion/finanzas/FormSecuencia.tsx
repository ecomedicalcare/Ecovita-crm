import { useEffect, useState } from 'react';
import { formatoNcf, maxNcf, type NcfSecuencia, type NcfTipo } from '@ecovita/shared';
import { Boton, Campo, CampoNumero, Codigo, Modal, Seleccion, nf, toast } from '@/kit';
import * as api from '../api';
import { ANCHO, CAMPOS, RES_INFO, RES_MAL } from '../clases';

/**
 * Nueva / editar secuencia (= formulario «Nueva secuencia» del CRM): tipo, rango autorizado, vencimiento (obligatorio en
 * e-NCF), alerta, número de autorización y nota; muestra en vivo cómo se verán el primero y el último comprobante.
 */
type F = { id?: number; ncf_tipo_id: number; desde: string; hasta: string; vence_el: string; alerta_agot: string; autorizacion: string; nota: string };
const finAnio = () => `${new Date().getFullYear()}-12-31`;

export function FormSecuencia({ inicial, tipos, onCerrar, onGuardado }: { inicial: Partial<NcfSecuencia> | null; tipos: NcfTipo[]; onCerrar: () => void; onGuardado: () => void }) {
  const [f, setF] = useState<F | null>(null), [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    if (!inicial) { setF(null); return; }
    const t0 = tipos.find((t) => t.activo && t.uso === 'ventas') ?? tipos[0];
    setF({ id: inicial.id, ncf_tipo_id: inicial.ncf_tipo_id ?? t0?.id ?? 0, desde: String(inicial.desde ?? 1), hasta: String(inicial.hasta ?? 500),
      vence_el: inicial.vence_el ?? (inicial.id ? '' : finAnio()), alerta_agot: String(inicial.alerta_agot ?? 20), autorizacion: inicial.autorizacion ?? '', nota: inicial.nota ?? '' });
  }, [inicial, tipos]);
  if (!f) return null;
  const tipo = tipos.find((t) => t.id === f.ncf_tipo_id), serie = tipo?.codigo ?? '', d = Number(f.desde), h = Number(f.hasta), ok = serie && d >= 1 && h >= d && h <= maxNcf(serie);
  const poner = <K extends keyof F>(k: K, v: F[K]) => setF((x) => (x ? { ...x, [k]: v } : x));
  const guardar = async () => {
    setOcupado(true);
    try { toast('ok', (await api.guardarNcf({ ...f, desde: d, hasta: h, alerta_agot: Number(f.alerta_agot) })).mensaje); onGuardado(); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto onCerrar={onCerrar} titulo={f.id ? `Editar secuencia ${serie}` : 'Nueva secuencia autorizada'} icono="receipt-text" tamano="lg"
      subtitulo="Copia los datos tal como vienen en la autorización de la DGII."
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} disabled={!ok} onClick={() => void guardar()}>Guardar secuencia</Boton></>}>
      <div className={CAMPOS}>
        <Seleccion etiqueta="Tipo de comprobante" obligatorio ayuda={tipo?.descripcion} valor={String(f.ncf_tipo_id)} deshabilitada={!!f.id} onCambiar={(v) => poner('ncf_tipo_id', Number(v))}
          opciones={[...tipos.filter((t) => !t.electronico), ...tipos.filter((t) => t.electronico)].map((t) => ({ valor: String(t.id), etiqueta: `${t.codigo} · ${t.nombre}`,
            grupo: t.electronico ? 'Electrónicos (e-NCF, serie E)' : 'En papel (serie B)' }))} />
        <Campo etiqueta="N.º de autorización DGII" maxLength={40} value={f.autorizacion} onChange={(e) => poner('autorizacion', e.target.value)} />
        <Campo etiqueta="Desde *" type="number" min={1} value={f.desde} onChange={(e) => poner('desde', e.target.value)} />
        <Campo etiqueta="Hasta *" type="number" min={1} value={f.hasta} onChange={(e) => poner('hasta', e.target.value)} />
        <Campo etiqueta={<>Vence{serie.startsWith('E') ? ' *' : ''}</>} ayuda={<>{serie.startsWith('E') ? 'Los e-NCF siempre tienen vencimiento.' : 'Los NCF de papel vencen el 31 de diciembre del año siguiente a su autorización.'}</>} type="date" value={f.vence_el} onChange={(e) => poner('vence_el', e.target.value)} />
        <CampoNumero etiqueta="Avisar cuando queden" unidad="números" min={1} valor={f.alerta_agot} onCambiar={(v) => poner('alerta_agot', v)} />
        <Campo etiqueta="Nota" className={ANCHO} maxLength={200} value={f.nota} placeholder="Para qué caja o sucursal" onChange={(e) => poner('nota', e.target.value)} />
      </div>
      {serie && <p className={ok ? RES_INFO : RES_MAL} role="status">
        <span>{ok ? <>Del <Codigo>{formatoNcf(serie, d)}</Codigo> al <Codigo>{formatoNcf(serie, h)}</Codigo>: {nf(h - d + 1)} comprobantes.</>
          : h > maxNcf(serie) ? `La serie ${serie} admite hasta ${nf(maxNcf(serie))}.` : 'Revisa el rango: «hasta» debe ser mayor o igual que «desde».'}</span></p>}
    </Modal>
  );
}
