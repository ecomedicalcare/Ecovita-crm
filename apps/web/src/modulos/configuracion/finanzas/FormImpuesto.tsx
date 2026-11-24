import { useEffect, useState } from 'react';
import { TIPOS_IMPUESTO, type Impuesto, type TipoImpuesto } from '@ecovita/shared';
import { Alternar, Boton, Modal, toast } from '@/kit';
import * as api from '../api';

/** Nuevo / editar impuesto (fin-1): código, nombre, tipo, tasa, a qué aplica y una nota. Una retención solo aplica a compras. */
type F = { id?: number; codigo: string; nombre: string; tipo: TipoImpuesto; tasa: string; aplica_a: 'ventas' | 'compras' | 'ambos'; nota: string };
const VACIO: F = { codigo: '', nombre: '', tipo: 'itbis', tasa: '', aplica_a: 'ambos', nota: '' };

export function FormImpuesto({ inicial, onCerrar, onGuardado }: { inicial: Partial<Impuesto> | null; onCerrar: () => void; onGuardado: () => void }) {
  const [f, setF] = useState<F>(VACIO), [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (inicial) setF({ ...VACIO, ...inicial, tasa: inicial.tasa === undefined ? '' : String(inicial.tasa), nota: inicial.nota ?? '' } as F); }, [inicial]);
  const poner = <K extends keyof F>(k: K, v: F[K]) => setF((x) => ({ ...x, [k]: v, ...(k === 'tipo' && String(v).startsWith('ret_') ? { aplica_a: 'compras' as const } : {}) }));
  const ret = f.tipo.startsWith('ret_'), tasa = Number(f.tasa.replace(',', '.'));
  const guardar = async () => {
    setOcupado(true);
    try { toast('ok', (await api.guardarImpuesto({ ...f, tasa })).mensaje); onGuardado(); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={!!inicial} onCerrar={onCerrar} titulo={f.id ? `Editar ${f.nombre || 'impuesto'}` : 'Nuevo impuesto'} icono="percent"
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} disabled={!f.codigo || !f.nombre || !(tasa >= 0 && tasa <= 100) || f.tasa === ''} onClick={() => void guardar()}>Guardar</Boton></>}>
      <div className="cfg-hub-grid">
        <label className="ck-field"><span className="ck-lbl">Código *</span><input className="ck-input" maxLength={20} value={f.codigo} placeholder="ITBIS18" onChange={(e) => poner('codigo', e.target.value.toUpperCase())} />
          <small className="cfg-hint">Letras, números y guiones; no se repite.</small></label>
        <label className="ck-field"><span className="ck-lbl">Nombre *</span><input className="ck-input" maxLength={80} value={f.nombre} placeholder="ITBIS 18 %" onChange={(e) => poner('nombre', e.target.value)} /></label>
        <label className="ck-field"><span className="ck-lbl">Tipo</span><select className="ck-select" value={f.tipo} onChange={(e) => poner('tipo', e.target.value as TipoImpuesto)}>
          {TIPOS_IMPUESTO.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        <label className="ck-field"><span className="ck-lbl">Tasa *</span><span className="cfg-sufijo"><input className="ck-input" inputMode="decimal" value={f.tasa} placeholder="18" onChange={(e) => poner('tasa', e.target.value)} /><em>%</em></span>
          {f.tasa !== '' && tasa >= 0 && <small className="cfg-hint">Sobre RD$ 1,000 = RD$ {(tasa * 10).toLocaleString('es-DO', { minimumFractionDigits: 2 })}{ret ? ' retenidos' : ''}.</small>}</label>
        <div className="ck-field"><span className="ck-lbl">Aplica a</span>{ret ? <b className="cfg-hub-dato">Compras (es una retención)</b>
          : <Alternar etiqueta="Aplica a" valor={f.aplica_a} onCambiar={(v) => poner('aplica_a', v as F['aplica_a'])} opciones={[{ valor: 'ventas', etiqueta: 'Ventas' }, { valor: 'compras', etiqueta: 'Compras' }, { valor: 'ambos', etiqueta: 'Ambas' }]} />}</div>
        <label className="ck-field"><span className="ck-lbl">Nota</span><input className="ck-input" maxLength={200} value={f.nota} placeholder="Cuándo se usa" onChange={(e) => poner('nota', e.target.value)} /></label>
      </div>
    </Modal>
  );
}
