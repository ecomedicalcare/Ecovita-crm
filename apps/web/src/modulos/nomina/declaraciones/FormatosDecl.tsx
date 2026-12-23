import { useEffect, useState } from 'react';
import { FORMATOS_DECL, NOMBRE_DECL, type ConfigDecl, type FormatoDecl, type Plantilla, type Vencimientos } from '@ecovita/shared';
import { Boton, Campo, CampoControl } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_DECL, guardarConfigDecl, verConfigDecl } from '../api';
import { APOYO, CAMPOS, TITULO } from '../clases';
import { hacer } from '../novedades/comun';
import { ModalPlantilla } from './ModalPlantilla';
import { Insignia } from '@/components/ecognia/Insignias';

/**
 * Parámetros › Declaraciones (nom-7d, D1, D5 y D6): el formato de cada archivo (el de fábrica, por confirmar, o el
 * ajustado por el centro) y las fechas de vencimiento con que se avisa. Se guardan juntos con «Guardar».
 */
const NUMEROS: [keyof Vencimientos, string, string][] = [
  ['tssDiaHabil', 'TSS: día hábil del mes siguiente', 'Hoy, el 3.er día hábil.'],
  ['ir3Dia', 'IR-3: día del mes siguiente', 'Si cae en feriado o fin de semana, pasa al siguiente hábil.'],
  ['ir17Dia', 'IR-17: día del mes siguiente', 'Si cae en feriado o fin de semana, pasa al siguiente hábil.'],
  ['dgt4Dia', 'DGT-4: día del mes siguiente', ''],
  ['avisoDias', 'Avisar con días de anticipación', ''],
];
const FECHAS: [keyof Vencimientos, string][] = [['ir13', 'IR-13 (MM-DD del año siguiente)'], ['dgt3', 'DGT-3 (MM-DD del año siguiente)']];

export function FormatosDecl() {
  const { datos: d } = useConsulta(CLAVE_DECL, verConfigDecl);
  const [c, setC] = useState<ConfigDecl | null>(null);
  const [editar, setEditar] = useState<{ tipo: FormatoDecl; base: Plantilla } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (d) setC(d.config); }, [d]);
  if (!d || !c) return <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>;
  const v = c.vencimientos;
  const ponerV = (x: Partial<Vencimientos>) => setC({ ...c, vencimientos: { ...v, ...x } });
  const ponerF = (t: FormatoDecl, p: Plantilla | null) => setC({ ...c, formatos: { ...c.formatos, [t]: p } });
  const guardar = async () => { setOcupado(true); await hacer(() => guardarConfigDecl(c)); setOcupado(false); };
  return (
    <section className="ck-card ck-apilado p-6 max-sm:p-4" aria-labelledby="decl-formatos">
      <div className="flex min-w-0 flex-col gap-2">
        <h2 id="decl-formatos" className={TITULO}>Declaraciones: formatos y vencimientos</h2>
        <p className={APOYO}>Los archivos de la TSS y del SIRLA vienen de fábrica y están por confirmar: ajústalos con el instructivo que te entregue cada institución.</p>
      </div>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {FORMATOS_DECL.map((t) => {
          const propio = c.formatos[t];
          return (
            <li key={t} className="flex min-w-0 flex-wrap items-center gap-2 rounded-md bg-muted p-4">
              <div className="flex min-w-0 flex-1 flex-col gap-2"><b>{NOMBRE_DECL[t]}</b>
                <Insignia tono={propio ? 'ok' : 'info'} className="self-start whitespace-normal">{propio ? `Ajustado: ${propio.nombre}` : 'De fábrica, por confirmar'}</Insignia></div>
              {d.editar && <div className="flex flex-wrap gap-2">
                {propio && <Boton tamano="sm" icono="rotate-ccw" onClick={() => ponerF(t, null)}>Volver al de fábrica</Boton>}
                <Boton tamano="sm" icono="pencil" onClick={() => setEditar({ tipo: t, base: propio ?? d.fabrica[t] })}>Ajustar</Boton>
              </div>}
            </li>);
        })}
      </ul>
      <div className={CAMPOS}>
        {NUMEROS.map(([k, t, a]) => (
          <CampoControl key={k} etiqueta={t} ayuda={a || undefined}>
            <Campo claseEntrada="tabular-nums" type="number" inputMode="numeric" min={1} max={k === 'avisoDias' ? 30 : k === 'tssDiaHabil' ? 10 : 28}
              value={v[k]} disabled={!d.editar} onChange={(x) => ponerV({ [k]: Number(x.target.value) || 1 })} />
          </CampoControl>))}
        {FECHAS.map(([k, t]) => (
          <CampoControl key={k} etiqueta={t}>
            <Campo claseEntrada="tabular-nums" maxLength={5} placeholder="MM-DD" value={v[k]} disabled={!d.editar}
              onChange={(x) => ponerV({ [k]: x.target.value.replace(/[^0-9-]/g, '') })} />
          </CampoControl>))}
      </div>
      {d.editar && <div className="flex flex-wrap justify-end gap-2">
        <Boton icono="check" ocupado={ocupado} onClick={() => void guardar()}>Guardar formatos</Boton>
      </div>}
      <ModalPlantilla tipo={editar?.tipo ?? null} base={editar?.base ?? null} onCerrar={() => setEditar(null)}
        onListo={(p) => { if (editar) ponerF(editar.tipo, p); setEditar(null); }} />
    </section>
  );
}
