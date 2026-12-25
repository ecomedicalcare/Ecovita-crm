import { useEffect, useState } from 'react';
import { cargoSchema, centroCostoSchema, departamentoSchema, type EstructuraNomina } from '@ecovita/shared';
import { Boton, BotonIcono, Campo, CampoControl, Icono, Modal, toast, Seleccion, Apilado, useErrores, useCambios } from '@/kit';
import { guardarEstructura } from './api';
import { APOYO, CAMPOS, TITULO } from './clases';


/**
 * Crear o editar un departamento, un cargo (con su escala salarial por nivel: mínimo y máximo mensual) o un centro de
 * costo (nom-1). La validación es la misma de la API (esquemas de shared).
 */
export type TipoEstructura = 'departamento' | 'cargo' | 'centro';
export type Pedido = { tipo: TipoEstructura; id?: number } | null;
type Nivel = { id?: number; nivel: string; minimo: string; maximo: string };
const TITULOS: Record<TipoEstructura, [string, string]> = { departamento: ['departamento', 'folder-tree'], cargo: ['cargo', 'briefcase'], centro: ['centro de costo', 'target'] };

export function ModalEstructura({ p, est, onCerrar }: { p: Pedido; est: EstructuraNomina | undefined; onCerrar: () => void }) {
  const [f, setF] = useState({ nombre: '', codigo: '', departamento_id: '' });
  const [niveles, setNiveles] = useState<Nivel[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const cambios = useCambios({ f, niveles }, true, est);
  const e = useErrores();
  useEffect(() => {
    if (!p) return;
    const d = p.tipo === 'departamento' ? est?.departamentos.find((x) => x.id === p.id) : undefined;
    const c = p.tipo === 'cargo' ? est?.cargos.find((x) => x.id === p.id) : undefined;
    const cc = p.tipo === 'centro' ? est?.centros.find((x) => x.id === p.id) : undefined;
    setF({ nombre: d?.nombre ?? c?.nombre ?? cc?.nombre ?? '', codigo: cc?.codigo ?? '', departamento_id: c?.departamento_id ? String(c.departamento_id) : '' });
    setNiveles(c?.niveles.map((n) => ({ id: n.id, nivel: n.nivel, minimo: String(n.minimo), maximo: String(n.maximo) })) ?? []);
  }, [p, est]);
  if (!p) return null;
  const [nombre, icono] = TITULOS[p.tipo];
  const guardar = async () => {
    if (ocupado) return;
    const datos = p.tipo === 'cargo'
      ? { id: p.id, nombre: f.nombre, departamento_id: f.departamento_id ? Number(f.departamento_id) : null,
        niveles: niveles.map((n) => ({ id: n.id, nivel: n.nivel, minimo: Number(n.minimo || 0), maximo: Number(n.maximo || 0) })) }
      : p.tipo === 'centro' ? { id: p.id, codigo: f.codigo, nombre: f.nombre } : { id: p.id, nombre: f.nombre };
    const esquema = p.tipo === 'cargo' ? cargoSchema : p.tipo === 'centro' ? centroCostoSchema : departamentoSchema;
    const d = e.validar(esquema.safeParse(datos));
    if (!d) return;
    setOcupado(true);
    try { toast('ok', (await guardarEstructura(p.tipo, datos)).mensaje); onCerrar(); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const cambiar = (i: number, x: Partial<Nivel>) => setNiveles((a) => a.map((n, j) => (j === i ? { ...n, ...x } : n)));
  return (
    <Modal abierto onCerrar={onCerrar} antesDeCerrar={cambios.preguntar} icono={icono} titulo={`${p.id ? 'Editar' : 'Nuevo'} ${nombre}`}
      pie={<><Boton onClick={cambios.cerrarCon(onCerrar)}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></>}>
      <Apilado como="form" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        <div className={CAMPOS}>
          {p.tipo === 'centro' && <CampoControl etiqueta="Código *" {...e.para('codigo')}><Campo maxLength={20} value={f.codigo} onChange={(e) => setF({ ...f, codigo: e.target.value })} /></CampoControl>}
          <CampoControl etiqueta="Nombre *" {...e.para('nombre')}><Campo maxLength={80} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></CampoControl>
          {p.tipo === 'cargo' && <CampoControl etiqueta="Departamento" {...e.para('departamento_id')}><Seleccion valor={f.departamento_id} onCambiar={(v) => setF({ ...f, departamento_id: v })} opciones={[{ valor: "", etiqueta: "Sin departamento" }, ...(est?.departamentos ?? []).map((d) => ({ valor: String(d.id), etiqueta: d.nombre }))]} /></CampoControl>}
        </div>
        {p.tipo === 'cargo' && <Apilado como="section" aria-label="Escala salarial">
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className={TITULO}><Icono n="chart-no-axes-column" /> Escala salarial</h3>
            <Boton tamano="sm" icono="plus" onClick={() => setNiveles((a) => [...a, { nivel: `Nivel ${a.length + 1}`, minimo: '', maximo: '' }])}>Agregar nivel</Boton></div>
          {niveles.length ? niveles.map((n, i) => (
            <div key={n.id ?? `n${i}`} className="grid grid-cols-1 items-end gap-2 sm:grid-cols-4">
              <CampoControl etiqueta="Nivel"><Campo maxLength={40} value={n.nivel} onChange={(e) => cambiar(i, { nivel: e.target.value })} /></CampoControl>
              <CampoControl etiqueta="Mínimo mensual"><Campo claseEntrada="tabular-nums" type="number" min={0} step="0.01" value={n.minimo} onChange={(e) => cambiar(i, { minimo: e.target.value })} /></CampoControl>
              <CampoControl etiqueta="Máximo mensual"><Campo claseEntrada="tabular-nums" type="number" min={0} step="0.01" value={n.maximo} onChange={(e) => cambiar(i, { maximo: e.target.value })} /></CampoControl>
              <BotonIcono icono="trash-2" etiqueta={`Quitar ${n.nivel}`} onClick={() => setNiveles((a) => a.filter((_, j) => j !== i))} />
            </div>)) : <p className={APOYO}>Sin escala: el cargo acepta cualquier salario. Con niveles, la ficha avisa si un salario queda fuera.</p>}
        </Apilado>}
      </Apilado>
    </Modal>
  );
}
