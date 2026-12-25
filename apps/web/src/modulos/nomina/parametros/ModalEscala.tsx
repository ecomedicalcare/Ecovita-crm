import { useEffect, useState } from 'react';
import { escalaNuevaSchema, escalaVigente, type TramoIsr } from '@ecovita/shared';
import { Boton, BotonIcono, Campo, CampoControl, Modal, Seleccion, Apilado, useErrores, useCambios } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { guardarEscala } from '../api';
import { APOYO, CAMPOS } from '../clases';
import { hacer } from '../novedades/comun';

/**
 * Escala del ISR de un año como oficial (nom-3, D3): reemplaza la cargada «Por confirmar» por la que publica la DGII.
 * Mientras la del año siga por confirmar, ninguna quincena de ese año se aprueba.
 */
type Tramo = { desde: string; tasa: string; fijo: string };

export function ModalEscala({ abierto, isr, onCerrar }: { abierto: boolean; isr: TramoIsr[]; onCerrar: () => void }) {
  const anios = [...new Set(isr.map((t) => t.vigenteDesde.slice(0, 4)))];
  const [anio, setAnio] = useState('');
  const [fuente, setFuente] = useState('');
  const [tramos, setTramos] = useState<Tramo[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const cambios = useCambios({ anio, fuente, tramos }, abierto, tramos.length);
  const cargar = (a: string) => {
    setAnio(a);
    setTramos(escalaVigente(isr, `${a}-12-31`).map((t) => ({ desde: String(t.desde), tasa: String(t.tasa), fijo: String(t.fijo) })));
  };
  useEffect(() => { if (abierto) { cargar(anios.find((a) => isr.some((t) => t.vigenteDesde.startsWith(a) && t.verificacion !== 'oficial')) ?? anios.at(-1) ?? ''); setFuente(''); setErr(null); e.limpiar(); } },
    [abierto]); // eslint-disable-line react-hooks/exhaustive-deps
  const pon = (i: number, x: Partial<Tramo>) => { setTramos((a) => a.map((t, j) => (j === i ? { ...t, ...x } : t))); setErr(null); };
  const e = useErrores(() => escalaNuevaSchema.safeParse({ desde: `${anio}-01-01`, fuente, tramos }));
  const guardar = async () => {
    if (ocupado) return;
    const d = e.validar();
    if (!d) return;
    setOcupado(true);
    if (await hacer(() => guardarEscala(d))) onCerrar();
    setOcupado(false);
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} antesDeCerrar={cambios.preguntar} tamano="lg" icono="landmark" titulo="Escala oficial del ISR" subtitulo="Cópiala de la publicación de la DGII: renta anual desde, tasa y monto fijo."
      pie={<><Boton onClick={cambios.cerrarCon(onCerrar)}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar como oficial</Boton></>}>
      <Apilado como="form" noValidate onSubmit={(x) => { x.preventDefault(); void guardar(); }}>
        <div className={CAMPOS}>
          <CampoControl etiqueta="Año *"><Seleccion valor={anio} onCambiar={(v) => cargar(v)} opciones={[...[...anios, String(Number(anios.at(-1) ?? new Date().getFullYear()) + 1)].filter((a, i, l) => l.indexOf(a) === i).map((a) => ({ valor: String(a), etiqueta: a }))]} /></CampoControl>
          <CampoControl etiqueta="Fuente *" ancho {...e.para('fuente')}><Campo maxLength={300} placeholder="Resolución o publicación de la DGII" value={fuente} onChange={(x) => { setFuente(x.target.value); setErr(null); }} /></CampoControl>
        </div>
        <ol className="m-0 flex list-none flex-col gap-4 p-0 max-sm:gap-6" aria-label="Tramos">
          {tramos.map((t, i) => (
            <li key={i} className="flex min-w-0 flex-wrap items-end gap-2 max-sm:border-t max-sm:border-border max-sm:pt-4 max-sm:first:border-t-0 max-sm:first:pt-0">
              <CampoControl etiqueta="Renta anual desde"><Campo claseEntrada="tabular-nums" type="number" inputMode="decimal" min={0} value={t.desde} onChange={(x) => pon(i, { desde: x.target.value })} /></CampoControl>
              <CampoControl etiqueta="Tasa (%)"><Campo claseEntrada="tabular-nums" type="number" inputMode="decimal" min={0} max={100} value={t.tasa} onChange={(x) => pon(i, { tasa: x.target.value })} /></CampoControl>
              <CampoControl etiqueta="Monto fijo"><Campo claseEntrada="tabular-nums" type="number" inputMode="decimal" min={0} value={t.fijo} onChange={(x) => pon(i, { fijo: x.target.value })} /></CampoControl>
              {tramos.length > 2 && <BotonIcono icono="trash-2" etiqueta={`Quitar el tramo ${i + 1}`} onClick={() => setTramos((a) => a.filter((_, j) => j !== i))} />}
            </li>))}
        </ol>
        {tramos.length < 8 && <Boton tamano="sm" icono="plus" className="self-start" onClick={() => setTramos((a) => [...a, { desde: '', tasa: '', fijo: '0' }])}>Agregar tramo</Boton>}
        <p className={APOYO}>El primer tramo es el exento (desde 0, tasa 0). La escala anterior de ese año se reemplaza y queda en la bitácora.</p>
        {(err ?? e.general([])) && <Aviso tono="peligro">{err ?? e.general([])}</Aviso>}
      </Apilado>
    </Modal>
  );
}
