import { useEffect, useState } from 'react';
import { CAMPOS_DECL, CAMPOS_LOTE_DECL, NOMBRE_CODIGO, plantillaArchivoSchema, type FormatoDecl, type Plantilla } from '@ecovita/shared';
import { Alternar, Boton, CampoControl, Modal } from '@/kit';
import { Casilla } from '@/components/ecognia/Chips';
import { Columnas } from '../banco/Columnas';
import { APOYO, CAMPOS, TITULO } from '../clases';
import { vistaPreviaDecl } from './muestra';

/**
 * Ajustar el formato de una declaración (nom-7d, D1 y D5) al instructivo vigente de la TSS o del SIRLA: tipo de
 * archivo, fechas, códigos (documento y novedad) y las columnas de cada línea, con vista previa de datos ficticios.
 */
const TIPOS = [{ valor: 'fijo', etiqueta: 'Ancho fijo' }, { valor: 'separado', etiqueta: 'Separado por un signo' }];
const cat = (c: Record<string, readonly [string, unknown]>): [string, string][] => [...Object.entries(c).map(([k, v]) => [k, v[0]] as [string, string]), ['texto', 'Texto fijo']];

export function ModalPlantilla({ tipo, base, onCerrar, onListo }: {
  tipo: FormatoDecl | null; base: Plantilla | null; onCerrar: () => void; onListo: (p: Plantilla) => void;
}) {
  const [f, setF] = useState<Plantilla | null>(base);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { setF(base); setErr(null); }, [base]);
  if (!f || !tipo) return <Modal abierto={false} onCerrar={onCerrar} titulo="" icono="file-text">{null}</Modal>;
  const poner = (x: Partial<Plantilla>) => { setF({ ...f, ...x }); setErr(null); };
  const listo = () => {
    const r = plantillaArchivoSchema.safeParse(f);
    if (!r.success) { setErr(r.error.issues[0]?.message ?? 'Revisa el formato.'); return; }
    onListo(r.data);
  };
  const fijo = f.tipo === 'fijo';
  return (
    <Modal abierto={!!base} onCerrar={onCerrar} icono="file-text" titulo="Formato de la declaración" subtitulo="Ajústelo al instructivo vigente." tamano="xl"
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="check" onClick={listo}>Usar este formato</Boton></>}>
      <form className="ck-apilado" noValidate onSubmit={(x) => { x.preventDefault(); listo(); }}>
        <div className={CAMPOS}>
          <CampoControl etiqueta="Nombre del formato *"><input className="ck-input" maxLength={60} value={f.nombre} onChange={(x) => poner({ nombre: x.target.value })} /></CampoControl>
          <CampoControl etiqueta="Tipo de archivo"><Alternar etiqueta="Tipo de archivo" opciones={TIPOS} valor={f.tipo} onCambiar={(v) => poner({ tipo: v as Plantilla['tipo'] })} /></CampoControl>
          {!fijo && <CampoControl etiqueta="Separador"><select className="ck-select" value={f.separador} onChange={(x) => poner({ separador: x.target.value as Plantilla['separador'] })}>
            <option value=",">Coma ( , )</option><option value=";">Punto y coma ( ; )</option><option value="|">Barra ( | )</option><option value="tab">Tabulador</option></select></CampoControl>}
          <CampoControl etiqueta="Decimales"><select className="ck-select" value={f.decimal} onChange={(x) => poner({ decimal: x.target.value as Plantilla['decimal'] })}>
            <option value="punto">Punto (1500.50)</option><option value="coma">Coma (1500,50)</option></select></CampoControl>
          <CampoControl etiqueta="Fecha"><select className="ck-select" value={f.fecha} onChange={(x) => poner({ fecha: x.target.value as Plantilla['fecha'] })}>
            {['DDMMAAAA', 'AAAAMMDD', 'DD/MM/AAAA', 'AAAA-MM-DD'].map((v) => <option key={v} value={v}>{v}</option>)}</select></CampoControl>
          <CampoControl etiqueta="Período"><select className="ck-select" value={f.periodo} onChange={(x) => poner({ periodo: x.target.value as Plantilla['periodo'] })}>
            {['MMAAAA', 'AAAAMM', 'MM/AAAA'].map((v) => <option key={v} value={v}>{v}</option>)}</select></CampoControl>
          <CampoControl etiqueta="Extensión"><select className="ck-select" value={f.extension} onChange={(x) => poner({ extension: x.target.value as Plantilla['extension'] })}>
            <option value="txt">.txt</option><option value="csv">.csv</option></select></CampoControl>
        </div>
        <div className="flex flex-wrap gap-4">
          {!fijo && <Casilla etiqueta="Primera línea con los títulos" checked={f.titulos} onCheckedChange={(v) => poner({ titulos: v === true })} />}
          <Casilla etiqueta="Sin tildes ni eñes" checked={f.sinTildes} onCheckedChange={(v) => poner({ sinTildes: v === true })} />
        </div>
        <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
          <legend className={TITULO}>Códigos</legend>
          <div className={CAMPOS}>
            {Object.entries(f.codigos).map(([k, v]) => (
              <CampoControl key={k} etiqueta={NOMBRE_CODIGO[k] ?? k}>
                <input className="ck-input" maxLength={10} value={v} onChange={(x) => poner({ codigos: { ...f.codigos, [k]: x.target.value } })} />
              </CampoControl>))}
          </div>
        </fieldset>
        <Columnas titulo="Encabezado" ayuda="Opcional: una línea al inicio (RNC, período…)." lote fijo={fijo} campos={cat(CAMPOS_LOTE_DECL)} cols={f.cabecera} onCambiar={(cabecera) => poner({ cabecera })} />
        <Columnas titulo="Línea de cada empleado" ayuda="Una línea por empleado o novedad." lote={false} fijo={fijo} campos={cat(CAMPOS_DECL[tipo])} cols={f.columnas} onCambiar={(columnas) => poner({ columnas })} />
        <Columnas titulo="Sumario" ayuda="Opcional: una línea al final con la cantidad y los totales." lote fijo={fijo} campos={cat(CAMPOS_LOTE_DECL)} cols={f.pie} onCambiar={(pie) => poner({ pie })} />
        <div className="flex min-w-0 flex-col gap-2">
          <p className={APOYO}>Vista previa con dos empleados ficticios{fijo ? ' (cada «·» es un espacio)' : ''}:</p>
          <pre className="ck-card m-0 overflow-x-auto p-4 font-mono text-xs leading-relaxed">{vistaPreviaDecl(tipo, f)}</pre>
        </div>
        {err && <p className="ck-tag ck-tag--danger m-0 self-start" role="alert">{err}</p>}
      </form>
    </Modal>
  );
}
