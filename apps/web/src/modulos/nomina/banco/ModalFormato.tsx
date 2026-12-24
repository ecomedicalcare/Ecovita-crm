import { useEffect, useState } from 'react';
import { formatoBancoSchema, type FormatoBanco } from '@ecovita/shared';
import { Alternar, Boton, Campo, CampoControl, Modal, Seleccion, Apilado, useErrores, useCambios } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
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
  const e = useErrores();
  const cambios = useCambios(f, false);
  useEffect(() => { setF(base); setErr(null); e.limpiar(); }, [base]);
  if (!f) return <Modal abierto={false} onCerrar={onCerrar} antesDeCerrar={cambios.preguntar} titulo="" icono="landmark">{null}</Modal>;
  const poner = (x: Partial<FormatoBanco>) => { setF({ ...f, ...x }); setErr(null); };
  const listo = () => {
    const d = e.validar(formatoBancoSchema.safeParse(f));
    if (!d) return;
    onListo(d);
  };
  const fijo = f.tipo === 'fijo';
  return (
    <Modal abierto={!!base} onCerrar={onCerrar} icono="landmark" titulo="Formato del banco" subtitulo="Ajústelo a la plantilla que le dio su banco." tamano="xl"
      pie={<><Boton onClick={cambios.cerrarCon(onCerrar)}>Cancelar</Boton><Boton variante="primary" icono="check" onClick={listo}>Usar este formato</Boton></>}>
      <Apilado como="form" noValidate onSubmit={(x) => { x.preventDefault(); listo(); }}>
        <div className={CAMPOS}>
          <CampoControl etiqueta="Nombre del formato *" {...e.para('nombre')}><Campo maxLength={60} value={f.nombre} onChange={(x) => poner({ nombre: x.target.value })} /></CampoControl>
          <CampoControl etiqueta="Tipo de archivo" {...e.para('tipo')}><Alternar etiqueta="Tipo de archivo" opciones={TIPOS} valor={f.tipo} onCambiar={(v) => poner({ tipo: v as FormatoBanco['tipo'] })} /></CampoControl>
          {!fijo && <CampoControl etiqueta="Separador" {...e.para('separador')}><Seleccion valor={f.separador} onCambiar={(v) => poner({ separador: v as FormatoBanco['separador'] })} opciones={[{ valor: ",", etiqueta: "Coma ( , )" }, { valor: ";", etiqueta: "Punto y coma ( ; )" }, { valor: "|", etiqueta: "Barra ( | )" }, { valor: "tab", etiqueta: "Tabulador" }]} /></CampoControl>}
          <CampoControl etiqueta="Decimales" {...e.para('decimal')}><Seleccion valor={f.decimal} onCambiar={(v) => poner({ decimal: v as FormatoBanco['decimal'] })} opciones={[{ valor: "punto", etiqueta: "Punto (1500.50)" }, { valor: "coma", etiqueta: "Coma (1500,50)" }]} /></CampoControl>
          <CampoControl etiqueta="Fecha" {...e.para('fecha')}><Seleccion valor={f.fecha} onCambiar={(v) => poner({ fecha: v as FormatoBanco['fecha'] })} opciones={[...['DDMMAAAA', 'AAAAMMDD', 'DD/MM/AAAA', 'AAAA-MM-DD'].map((v) => ({ valor: String(v), etiqueta: v }))]} /></CampoControl>
          <CampoControl etiqueta="Código de cuenta de ahorro" {...e.para('ahorro')}><Campo maxLength={10} value={f.ahorro} onChange={(x) => poner({ ahorro: x.target.value })} /></CampoControl>
          <CampoControl etiqueta="Código de cuenta corriente" {...e.para('corriente')}><Campo maxLength={10} value={f.corriente} onChange={(x) => poner({ corriente: x.target.value })} /></CampoControl>
          <CampoControl etiqueta="Extensión" {...e.para('extension')}><Seleccion valor={f.extension} onCambiar={(v) => poner({ extension: v as FormatoBanco['extension'] })} opciones={[{ valor: "txt", etiqueta: ".txt" }, { valor: "csv", etiqueta: ".csv" }]} /></CampoControl>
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
        {(err ?? e.general(["ahorro", "corriente", "decimal", "extension", "fecha", "nombre", "separador", "tipo"])) && <Aviso tono="peligro">{err ?? e.general(["ahorro", "corriente", "decimal", "extension", "fecha", "nombre", "separador", "tipo"])}</Aviso>}
      </Apilado>
    </Modal>
  );
}
