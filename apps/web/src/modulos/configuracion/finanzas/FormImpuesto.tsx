import { useEffect, useState } from 'react';
import { TIPOS_IMPUESTO, type Impuesto, type TipoImpuesto } from '@ecovita/shared';
import { Alternar, Boton, Campo, CampoNumero, Modal, Rotulo, Seleccion, toast } from '@/kit';
import * as api from '../api';
import { CAMPOS } from '../clases';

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
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} disabled={!f.codigo || !f.nombre || !(tasa >= 0 && tasa <= 100) || f.tasa === ''} onClick={() => void guardar()}>Guardar impuesto</Boton></>}>
      <div className={CAMPOS}>
        <Campo etiqueta="Código *" ayuda="Letras, números y guiones; no se repite." maxLength={20} value={f.codigo} placeholder="ITBIS18" onChange={(e) => poner('codigo', e.target.value.toUpperCase())} />
        <Campo etiqueta="Nombre *" maxLength={80} value={f.nombre} placeholder="ITBIS 18 %" onChange={(e) => poner('nombre', e.target.value)} />
        <Seleccion etiqueta="Tipo" valor={f.tipo} onCambiar={(v) => poner('tipo', v as TipoImpuesto)} opciones={TIPOS_IMPUESTO.map(([k, t]) => ({ valor: k, etiqueta: t }))} />
        <CampoNumero etiqueta="Tasa" obligatorio unidad="%" decimales min={0} valor={f.tasa} placeholder="18" onCambiar={(v) => poner('tasa', v)}
          ayuda={f.tasa !== '' && tasa >= 0 ? `Sobre RD$ 1,000 = RD$ ${(tasa * 10).toLocaleString('es-DO', { minimumFractionDigits: 2 })}${ret ? ' retenidos' : ''}.` : undefined} />
        <div className="flex min-w-0 flex-col gap-2"><Rotulo>Aplica a</Rotulo>{ret ? <b className="text-sm">Compras (es una retención)</b>
          : <Alternar etiqueta="Aplica a" valor={f.aplica_a} onCambiar={(v) => poner('aplica_a', v as F['aplica_a'])} opciones={[{ valor: 'ventas', etiqueta: 'Ventas' }, { valor: 'compras', etiqueta: 'Compras' }, { valor: 'ambos', etiqueta: 'Ambas' }]} />}</div>
        <Campo etiqueta="Nota" maxLength={200} value={f.nota} placeholder="Cuándo se usa" onChange={(e) => poner('nota', e.target.value)} />
      </div>
    </Modal>
  );
}
