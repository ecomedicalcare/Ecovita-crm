import { useEffect, useState } from 'react';
import { CAMPOS_DECL, CAMPOS_LOTE_DECL, NOMBRE_CODIGO, plantillaArchivoSchema, type FormatoDecl, type Plantilla } from '@ecovita/shared';
import { Alternar, Boton, Campo, CampoControl, Modal, Seleccion, Apilado, useErrores, useCambios } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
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
  const e = useErrores();
  const cambios = useCambios(f, false);
  useEffect(() => { setF(base); setErr(null); e.limpiar(); }, [base]);
  if (!f || !tipo) return <Modal abierto={false} onCerrar={onCerrar} antesDeCerrar={cambios.preguntar} titulo="" icono="file-text">{null}</Modal>;
  const poner = (x: Partial<Plantilla>) => { setF({ ...f, ...x }); setErr(null); };
  const listo = () => {
    const d = e.validar(plantillaArchivoSchema.safeParse(f));
    if (!d) return;
    onListo(d);
  };
  const fijo = f.tipo === 'fijo';
  return (
    <Modal abierto={!!base} onCerrar={onCerrar} icono="file-text" titulo="Formato de la declaración" subtitulo="Ajústelo al instructivo vigente." tamano="xl"
      pie={<><Boton onClick={cambios.cerrarCon(onCerrar)}>Cancelar</Boton><Boton variante="primary" icono="check" onClick={listo}>Usar este formato</Boton></>}>
      <Apilado como="form" noValidate onSubmit={(x) => { x.preventDefault(); listo(); }}>
        <div className={CAMPOS}>
          <CampoControl etiqueta="Nombre del formato *" {...e.para('nombre')}><Campo maxLength={60} value={f.nombre} onChange={(x) => poner({ nombre: x.target.value })} /></CampoControl>
          <CampoControl etiqueta="Tipo de archivo" {...e.para('tipo')}><Alternar etiqueta="Tipo de archivo" opciones={TIPOS} valor={f.tipo} onCambiar={(v) => poner({ tipo: v as Plantilla['tipo'] })} /></CampoControl>
          {!fijo && <CampoControl etiqueta="Separador" {...e.para('separador')}><Seleccion valor={f.separador} onCambiar={(v) => poner({ separador: v as Plantilla['separador'] })} opciones={[{ valor: ",", etiqueta: "Coma ( , )" }, { valor: ";", etiqueta: "Punto y coma ( ; )" }, { valor: "|", etiqueta: "Barra ( | )" }, { valor: "tab", etiqueta: "Tabulador" }]} /></CampoControl>}
          <CampoControl etiqueta="Decimales" {...e.para('decimal')}><Seleccion valor={f.decimal} onCambiar={(v) => poner({ decimal: v as Plantilla['decimal'] })} opciones={[{ valor: "punto", etiqueta: "Punto (1500.50)" }, { valor: "coma", etiqueta: "Coma (1500,50)" }]} /></CampoControl>
          <CampoControl etiqueta="Fecha" {...e.para('fecha')}><Seleccion valor={f.fecha} onCambiar={(v) => poner({ fecha: v as Plantilla['fecha'] })} opciones={[...['DDMMAAAA', 'AAAAMMDD', 'DD/MM/AAAA', 'AAAA-MM-DD'].map((v) => ({ valor: String(v), etiqueta: v }))]} /></CampoControl>
          <CampoControl etiqueta="Período" {...e.para('periodo')}><Seleccion valor={f.periodo} onCambiar={(v) => poner({ periodo: v as Plantilla['periodo'] })} opciones={[...['MMAAAA', 'AAAAMM', 'MM/AAAA'].map((v) => ({ valor: String(v), etiqueta: v }))]} /></CampoControl>
          <CampoControl etiqueta="Extensión" {...e.para('extension')}><Seleccion valor={f.extension} onCambiar={(v) => poner({ extension: v as Plantilla['extension'] })} opciones={[{ valor: "txt", etiqueta: ".txt" }, { valor: "csv", etiqueta: ".csv" }]} /></CampoControl>
        </div>
        <div className="flex flex-wrap gap-4">
          {!fijo && <Casilla etiqueta="Primera línea con los títulos" checked={f.titulos} onCheckedChange={(v) => poner({ titulos: v === true })} />}
          <Casilla etiqueta="Sin tildes ni eñes" checked={f.sinTildes} onCheckedChange={(v) => poner({ sinTildes: v === true })} />
        </div>
        <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
          <legend className={TITULO}>Códigos</legend>
          <div className={CAMPOS}>
            {Object.entries(f.codigos).map(([k, v]) => (
              <CampoControl key={k} etiqueta={NOMBRE_CODIGO[k] ?? k} {...e.para('codigos')}>
                <Campo maxLength={10} value={v} onChange={(x) => poner({ codigos: { ...f.codigos, [k]: x.target.value } })} />
              </CampoControl>))}
          </div>
        </fieldset>
        <Columnas titulo="Encabezado" ayuda="Opcional: una línea al inicio (RNC, período…)." lote fijo={fijo} campos={cat(CAMPOS_LOTE_DECL)} cols={f.cabecera} onCambiar={(cabecera) => poner({ cabecera })} />
        <Columnas titulo="Línea de cada empleado" ayuda="Una línea por empleado o novedad." lote={false} fijo={fijo} campos={cat(CAMPOS_DECL[tipo])} cols={f.columnas} onCambiar={(columnas) => poner({ columnas })} />
        <Columnas titulo="Sumario" ayuda="Opcional: una línea al final con la cantidad y los totales." lote fijo={fijo} campos={cat(CAMPOS_LOTE_DECL)} cols={f.pie} onCambiar={(pie) => poner({ pie })} />
        <div className="flex min-w-0 flex-col gap-2">
          <p className={APOYO}>Vista previa con dos empleados ficticios{fijo ? ' (cada «·» es un espacio)' : ''}:</p>
          <pre className="m-0 rounded-lg border border-border bg-card overflow-x-auto p-4 font-mono text-xs leading-relaxed">{vistaPreviaDecl(tipo, f)}</pre>
        </div>
        {(err ?? e.general(["codigos", "decimal", "extension", "fecha", "nombre", "periodo", "separador", "tipo"])) && <Aviso tono="peligro">{err ?? e.general(["codigos", "decimal", "extension", "fecha", "nombre", "periodo", "separador", "tipo"])}</Aviso>}
      </Apilado>
    </Modal>
  );
}
