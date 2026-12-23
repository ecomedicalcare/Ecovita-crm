import { useEffect, useState } from 'react';
import { BANCOS, NOMBRE_BANCO, formatoDe, type BancoNomina as Banco, type ConfigBancoNomina, type FormatoBanco } from '@ecovita/shared';
import { Boton, Campo, CampoControl } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_BANCO, guardarBanco, verBanco } from '../api';
import { APOYO, CAMPOS, TITULO } from '../clases';
import { hacer } from '../novedades/comun';
import { ModalFormato } from './ModalFormato';
import { vistaPrevia } from './muestra';

/**
 * Banco de la nómina del centro (nom-6, Carlos 15-dic-2026): cada centro elige su banco y el archivo de pago sale en su
 * formato. Banreservas, Popular y BHD León vienen de fábrica como punto de partida; «Copiar y ajustar» los vuelve un
 * formato propio para dejarlos iguales a la plantilla del banco, y «Personalizado» sirve para cualquier otro banco.
 */
const VACIO: ConfigBancoNomina = { banco: 'banreservas', propio: null, cuentaEmpresa: '' };

export function BancoNomina() {
  const { datos: d } = useConsulta(CLAVE_BANCO, verBanco);
  const [c, setC] = useState<ConfigBancoNomina>(VACIO);
  const [editar, setEditar] = useState<FormatoBanco | null>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (d) setC(d.config ?? VACIO); }, [d]);
  if (!d) return <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>;
  const propioSinHacer = c.banco === 'propio' && !c.propio;
  const f = propioSinHacer ? null : formatoDe(c);
  const guardar = async () => { setOcupado(true); await hacer(() => guardarBanco(c)); setOcupado(false); };
  const copiar = () => setEditar({ ...(c.banco === 'propio' && c.propio ? c.propio : d.fabrica[c.banco === 'propio' ? 'banreservas' : c.banco]),
    nombre: c.banco === 'propio' && c.propio ? c.propio.nombre : `${NOMBRE_BANCO[c.banco]} (ajustado)` });
  return (
    <section className="ck-card ck-apilado p-6 max-sm:p-4" aria-labelledby="banco-nomina">
      <div className="flex min-w-0 flex-col gap-2">
        <h2 id="banco-nomina" className={TITULO}>Banco de la nómina</h2>
        <p className={APOYO}>El archivo para pagar por transferencia sale en el formato del banco que elija este centro.</p>
        {!d.config && <p className="ck-tag ck-tag--warn m-0 self-start whitespace-normal">Todavía no se ha elegido el banco: el archivo no se puede bajar.</p>}
      </div>
      <div className={CAMPOS}>
        <CampoControl etiqueta="Banco">
          <select className="ck-select w-full" value={c.banco} disabled={!d.editar} onChange={(x) => setC({ ...c, banco: x.target.value as Banco })}>
            {BANCOS.map((b) => <option key={b} value={b}>{b === 'propio' && c.propio ? `Personalizado: ${c.propio.nombre}` : NOMBRE_BANCO[b]}</option>)}
          </select></CampoControl>
        <CampoControl etiqueta="Cuenta de la empresa" ayuda="La que se debita al pagar. Solo números y guiones.">
          <Campo claseEntrada="tabular-nums" inputMode="numeric" maxLength={30} value={c.cuentaEmpresa} disabled={!d.editar}
            onChange={(x) => setC({ ...c, cuentaEmpresa: x.target.value.replace(/[^0-9-]/g, '') })} /></CampoControl>
      </div>
      {c.banco !== 'propio' && <p className="ck-tag ck-tag--info m-0 self-start whitespace-normal">
        Formato de fábrica por confirmar: compáralo con la plantilla que te dé {NOMBRE_BANCO[c.banco]}. Si algo no coincide, usa «Copiar y ajustar».</p>}
      {propioSinHacer
        ? <p className={APOYO}>Confeccione el formato con las columnas que pide su banco.</p>
        : f && <div className="flex min-w-0 flex-col gap-2">
          <p className={APOYO}>{f.tipo === 'fijo' ? 'Ancho fijo' : `Separado por «${f.separador === 'tab' ? 'tabulador' : f.separador}»`} · archivo .{f.extension} · vista previa con datos ficticios:</p>
          <pre className="m-0 overflow-x-auto rounded-md bg-muted p-4 font-mono text-xs leading-relaxed">{vistaPrevia(f)}</pre>
        </div>}
      {d.editar && <div className="flex flex-wrap justify-end gap-2">
        <Boton icono={propioSinHacer ? 'plus' : 'pencil'} onClick={copiar}>{propioSinHacer ? 'Confeccionar el formato' : c.banco === 'propio' ? 'Editar el formato' : 'Copiar y ajustar'}</Boton>
        <Boton variante="primary" icono="check" ocupado={ocupado} disabled={propioSinHacer} onClick={() => void guardar()}>Guardar</Boton>
      </div>}
      <ModalFormato base={editar} onCerrar={() => setEditar(null)} onListo={(propio) => { setC({ ...c, banco: 'propio', propio }); setEditar(null); }} />
    </section>
  );
}
