import { useEffect, useState } from 'react';
import { formatoBancoSchema, type FormatoBanco } from '@ecovita/shared';
import { Alternar, Boton, CampoControl, Modal } from '@/kit';
import { Casilla } from '@/components/ecognia/Chips';
import { APOYO, CAMPOS } from '../clases';
import { Columnas } from './Columnas';
import { vistaPrevia } from './muestra';

/**
 * Confeccionar el formato del banco (nom-6): para un banco que no está entre los de fábrica o para ajustar uno de ellos
 * a la plantilla que entregó el banco. La vista previa usa dos empleados ficticios y cambia con cada ajuste.
 */
const TIPOS = [{ valor: 'separado', etiqueta: 'Separado por un signo' }, { valor: 'fijo', etiqueta: 'Ancho fijo' }];

export function ModalFormato({ base, onCerrar, onListo }: { base: FormatoBanco | null; onCerrar: () => void; onListo: (f: FormatoBanco) => void }) {
  const [f, setF] = useState<FormatoBanco | null>(base);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { setF(base); setErr(null); }, [base]);
  if (!f) return <Modal abierto={false} onCerrar={onCerrar} titulo="" icono="landmark">{null}</Modal>;
  const poner = (x: Partial<FormatoBanco>) => { setF({ ...f, ...x }); setErr(null); };
  const listo = () => {
    const r = formatoBancoSchema.safeParse(f);
    if (!r.success) { setErr(r.error.issues[0]?.message ?? 'Revisa el formato.'); return; }
    onListo(r.data);
  };
  const fijo = f.tipo === 'fijo';
  return (
    <Modal abierto={!!base} onCerrar={onCerrar} icono="landmark" titulo="Formato del banco" subtitulo="Ajústelo a la plantilla que le dio su banco." tamano="xl"
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="check" onClick={listo}>Usar este formato</Boton></>}>
      <form className="ck-apilado" noValidate onSubmit={(x) => { x.preventDefault(); listo(); }}>
        <div className={CAMPOS}>
          <CampoControl etiqueta="Nombre del formato *"><input className="ck-input" maxLength={60} value={f.nombre} onChange={(x) => poner({ nombre: x.target.value })} /></CampoControl>
          <CampoControl etiqueta="Tipo de archivo"><Alternar etiqueta="Tipo de archivo" opciones={TIPOS} valor={f.tipo} onCambiar={(v) => poner({ tipo: v as FormatoBanco['tipo'] })} /></CampoControl>
          {!fijo && <CampoControl etiqueta="Separador"><select className="ck-select" value={f.separador} onChange={(x) => poner({ separador: x.target.value as FormatoBanco['separador'] })}>
            <option value=",">Coma ( , )</option><option value=";">Punto y coma ( ; )</option><option value="|">Barra ( | )</option><option value="tab">Tabulador</option></select></CampoControl>}
          <CampoControl etiqueta="Decimales"><select className="ck-select" value={f.decimal} onChange={(x) => poner({ decimal: x.target.value as FormatoBanco['decimal'] })}>
            <option value="punto">Punto (1500.50)</option><option value="coma">Coma (1500,50)</option></select></CampoControl>
          <CampoControl etiqueta="Fecha"><select className="ck-select" value={f.fecha} onChange={(x) => poner({ fecha: x.target.value as FormatoBanco['fecha'] })}>
            {['DDMMAAAA', 'AAAAMMDD', 'DD/MM/AAAA', 'AAAA-MM-DD'].map((v) => <option key={v} value={v}>{v}</option>)}</select></CampoControl>
          <CampoControl etiqueta="Código de cuenta de ahorro"><input className="ck-input" maxLength={10} value={f.ahorro} onChange={(x) => poner({ ahorro: x.target.value })} /></CampoControl>
          <CampoControl etiqueta="Código de cuenta corriente"><input className="ck-input" maxLength={10} value={f.corriente} onChange={(x) => poner({ corriente: x.target.value })} /></CampoControl>
          <CampoControl etiqueta="Extensión"><select className="ck-select" value={f.extension} onChange={(x) => poner({ extension: x.target.value as FormatoBanco['extension'] })}>
            <option value="txt">.txt</option><option value="csv">.csv</option></select></CampoControl>
        </div>
        <div className="flex flex-wrap gap-4">
          {!fijo && <Casilla etiqueta="Primera línea con los títulos" checked={f.titulos} onCheckedChange={(v) => poner({ titulos: v === true })} />}
          <Casilla etiqueta="Sin tildes ni eñes" ayuda="Muchos bancos solo aceptan letras sin acento." checked={f.sinTildes} onCheckedChange={(v) => poner({ sinTildes: v === true })} />
        </div>
        <Columnas titulo="Línea de cabecera" ayuda="Opcional: una línea al inicio con los datos del lote." lote fijo={fijo} cols={f.cabecera} onCambiar={(cabecera) => poner({ cabecera })} />
        <Columnas titulo="Línea de cada empleado" ayuda="Una línea por cada pago." lote={false} fijo={fijo} cols={f.columnas} onCambiar={(columnas) => poner({ columnas })} />
        <Columnas titulo="Línea de totales" ayuda="Opcional: una línea al final con la cantidad y el total." lote fijo={fijo} cols={f.pie} onCambiar={(pie) => poner({ pie })} />
        <div className="flex min-w-0 flex-col gap-2">
          <p className={APOYO}>Vista previa con dos empleados ficticios{fijo ? ' (cada «·» es un espacio)' : ''}:</p>
          <pre className="m-0 overflow-x-auto rounded-md bg-muted p-4 font-mono text-xs leading-relaxed">{vistaPrevia(f)}</pre>
        </div>
        {err && <p className="ck-tag ck-tag--danger m-0 self-start" role="alert">{err}</p>}
      </form>
    </Modal>
  );
}
