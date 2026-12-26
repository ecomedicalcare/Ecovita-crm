import { useState } from 'react';
import { ECO_IA_TOPES, type AjustesIaEco, type PanelIaEco } from '@ecovita/shared';
import { Boton, CampoNumero, Interruptor, Seleccion, TarjetasCifra, toast } from '@/kit';
import { Vacio } from '@/components/ecognia/Vacio';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/** eco-7 · Configuraciones › Asistente IA › IA de pago: encenderla, el modelo, los topes y lo gastado en el mes. */
const usd = (n: number) => `US$${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** «Opus 5.5 · 4 ¢»: corto, para que quepa en el celular. */
const nombre = (id: string) => id.replace(/^claude-([a-z])([a-z]+)-(\d+)(?:-(\d+))?$/, (_, a: string, b: string, x: string, y?: string) => `${a.toUpperCase()}${b} ${x}${y ? `.${y}` : ''}`);
const precio = (c: number) => (c < 0.01 ? 'menos de US$0.01' : usd(c));
/** «Unas 350 preguntas con US$10». */
const alcanza = (costo: number, tope: number) => { const n = tope / costo; return (n >= 1000 ? Math.floor(n / 1000) * 1000 : n >= 50 ? Math.floor(n / 10) * 10 : Math.floor(n)).toLocaleString('es-DO'); };

function Formulario({ d }: { d: PanelIaEco }) {
  const [activa, setActiva] = useState(d.activa), [mes, setMes] = useState(String(d.tope_mes)), [dia, setDia] = useState(String(d.tope_dia)), [modelo, setModelo] = useState(d.modelo);
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState('');
  const nMes = Number(mes), nDia = Number(dia), { mes: M, dia: D } = ECO_IA_TOPES;
  const eMes = mes !== '' && nMes >= M.min && nMes <= M.max ? null : `De US$${M.min} a US$${M.max}.`, eDia = Number.isInteger(nDia) && nDia >= D.min && nDia <= D.max ? null : `De ${D.min} a ${D.max}.`;
  const costo = d.modelos.find((m) => m.id === (modelo || d.modelo_general))?.costo ?? null;
  const guardar = async () => {
    if (eMes || eDia) return;
    setOcupado(true); setError('');
    const a: AjustesIaEco = { activa, tope_mes: nMes, tope_dia: nDia, modelo };
    try { toast('ok', await api.guardarIa(a)); } catch (e) { setError((e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Card className="gap-6 p-6 max-sm:p-4">
      <form className="flex flex-col gap-6" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        <div className="flex flex-col gap-2 pointer-coarse:*:first:min-h-12">
          <Interruptor checked={activa} onChange={(e) => setActiva(e.target.checked)} etiqueta="Permitir preguntarle a la IA de pago" />
          <p className="m-0 text-sm text-muted-foreground">Eco contesta primero, sin costo. Solo si no sabe, quien tenga el permiso «Puede preguntarle a la IA de pago» ve el botón para preguntarle a {d.proveedor}.</p>
          {!d.con_clave && <p className="m-0 text-sm">Falta la clave de {d.proveedor}. Ponla en Configuraciones › IA y APIs.</p>}
        </div>
        <div className="grid grid-cols-2 gap-6 max-sm:grid-cols-1">
          <CampoNumero etiqueta="Tope al mes, entre todos" unidad="US$" decimales valor={mes} onCambiar={setMes} min={M.min} max={M.max} error={eMes} ayuda="Al llegar, la IA se apaga hasta el mes siguiente." />
          <CampoNumero etiqueta="Preguntas por persona al día" valor={dia} onCambiar={setDia} min={D.min} max={D.max} error={eDia} ayuda="Lo que Eco sabe no cuenta." />
          <Seleccion className="col-span-full" etiqueta="Modelo" valor={modelo || d.modelo_general} onCambiar={(v) => setModelo(v === d.modelo_general ? '' : v)}
            ayuda={costo ? `Cada pregunta cuesta ${costo < 0.01 ? '' : 'unos '}${precio(costo)}. El tope alcanza para unas ${alcanza(costo, nMes || M.def)} al mes.` : 'Ecognia no conoce el precio de este modelo y lo cuenta como el más caro.'}
            opciones={d.modelos.map((m) => ({ valor: m.id, etiqueta: m.costo ? `${nombre(m.id)} · ${m.costo < 0.01 ? 'menos de 1' : Math.round(m.costo * 100)} ¢` : nombre(m.id) }))} />
        </div>
        {error && <p role="alert" className="m-0 text-sm text-destructive">{error}</p>}
        <Boton type="submit" variante="primary" className="self-start max-sm:w-full pointer-coarse:min-h-12" ocupado={ocupado}>Guardar</Boton>
      </form>
    </Card>
  );
}

export function IaPago() {
  const { datos: d, error, recargar } = useConsulta(api.CLAVE_IA, api.panelIa);
  if (!d) return error ? <Vacio caso="error" titulo="No se pudo cargar la IA de pago" detalle={error} onReintentar={recargar} /> : <div className="flex flex-col gap-6" aria-busy="true"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>;
  return (
    <div className="flex flex-col gap-6">
      <TarjetasCifra etiqueta="La IA de pago este mes" className="max-lg:grid max-lg:grid-cols-2 xxs:grid-cols-1" cifras={[
        { icono: 'wallet', etiqueta: 'Gastado este mes', valor: usd(d.uso.gastado) }, { icono: 'gauge', etiqueta: 'Queda del tope', valor: usd(Math.max(0, d.tope_mes - d.uso.gastado)) },
        { icono: 'sparkles', etiqueta: 'Preguntas a la IA', valor: d.uso.preguntas }, { icono: 'users', etiqueta: 'Personas que la usaron', valor: d.uso.personas }]} />
      <Formulario d={d} />
      <p className="m-0 text-xs text-muted-foreground">Sale de Ecognia la pregunta, sin nombres, cédulas ni teléfonos, y los temas de la guía. Nunca los datos del centro ni de los pacientes. El costo es aproximado: el exacto lo da {d.proveedor}.</p>
    </div>
  );
}
