import { useEffect, useState } from 'react';
import { formatoNcf, maxNcf, type NcfSecuencia, type NcfTipo } from '@ecovita/shared';
import { Boton, Modal, nf, toast } from '@/kit';
import * as api from '../api';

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
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} disabled={!ok} onClick={() => void guardar()}>Guardar</Boton></>}>
      <div className="cfg-hub-grid">
        <label className="ck-field"><span className="ck-lbl">Tipo de comprobante *</span>
          <select className="ck-select" value={f.ncf_tipo_id} disabled={!!f.id} onChange={(e) => poner('ncf_tipo_id', Number(e.target.value))}>
            <optgroup label="En papel (serie B)">{tipos.filter((t) => !t.electronico).map((t) => <option key={t.id} value={t.id}>{t.codigo} · {t.nombre}</option>)}</optgroup>
            <optgroup label="Electrónicos (e-NCF, serie E)">{tipos.filter((t) => t.electronico).map((t) => <option key={t.id} value={t.id}>{t.codigo} · {t.nombre}</option>)}</optgroup>
          </select><small className="cfg-hint">{tipo?.descripcion}</small></label>
        <label className="ck-field"><span className="ck-lbl">N.º de autorización DGII</span><input className="ck-input" maxLength={40} value={f.autorizacion} onChange={(e) => poner('autorizacion', e.target.value)} /></label>
        <label className="ck-field"><span className="ck-lbl">Desde *</span><input className="ck-input" type="number" min={1} value={f.desde} onChange={(e) => poner('desde', e.target.value)} /></label>
        <label className="ck-field"><span className="ck-lbl">Hasta *</span><input className="ck-input" type="number" min={1} value={f.hasta} onChange={(e) => poner('hasta', e.target.value)} /></label>
        <label className="ck-field"><span className="ck-lbl">Vence{serie.startsWith('E') ? ' *' : ''}</span><input className="ck-input" type="date" value={f.vence_el} onChange={(e) => poner('vence_el', e.target.value)} />
          <small className="cfg-hint">{serie.startsWith('E') ? 'Los e-NCF siempre tienen vencimiento.' : 'Los NCF de papel vencen el 31 de diciembre del año siguiente a su autorización.'}</small></label>
        <label className="ck-field"><span className="ck-lbl">Avisar cuando queden</span><span className="cfg-sufijo"><input className="ck-input" type="number" min={1} value={f.alerta_agot} onChange={(e) => poner('alerta_agot', e.target.value)} /><em>números</em></span></label>
        <label className="ck-field cfg-full"><span className="ck-lbl">Nota</span><input className="ck-input" maxLength={200} value={f.nota} placeholder="Para qué caja o sucursal" onChange={(e) => poner('nota', e.target.value)} /></label>
      </div>
      {serie && <p className={`cfg-hub-res${ok ? ' is-ok' : ' is-mal'}`} role="status">
        <span>{ok ? <>Del <b className="ck-code">{formatoNcf(serie, d)}</b> al <b className="ck-code">{formatoNcf(serie, h)}</b>: {nf(h - d + 1)} comprobantes.</>
          : h > maxNcf(serie) ? `La serie ${serie} admite hasta ${nf(maxNcf(serie))}.` : 'Revisa el rango: «hasta» debe ser mayor o igual que «desde».'}</span></p>}
    </Modal>
  );
}
