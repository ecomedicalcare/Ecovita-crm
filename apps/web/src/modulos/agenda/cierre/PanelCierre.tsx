import { CZ } from './clases';
import { CampoFecha } from '@/components/ecognia/CamposTiempo';
import { useEffect, useMemo, useState } from 'react';
import type { OpcionesAgenda } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Modal, PestanasGoo, Vacio, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { cierre, claveCierre, type Cierre, type FiltroCierre, type PeriodoCierre } from '../api';
import { imprimirCierre } from '../imprimir';
import { documentoCierre, guardarOpc, opcGuardadas } from './recibo';
import { Previa } from './Previa';
import { dinero, sumar, sumarMes } from '../util';
import { Automatico, Filtros, type Formato } from './Opciones';
import { Elegir, Kpis, Metodos, Serie } from './Resumen';
import { Produccion } from './Produccion';
import { useAuth } from '@/auth/AuthContext';
import { escribirDoc } from '@/lib/ventanaDoc';
import { copiarTexto } from '@/lib/portapapeles';
import '@/kit/estilos/modulos/agenda.css';
import '@/kit/estilos/modulos/historia.css';

/**
 * Recibo de cierre (agenda-cierre.php + agenda-cierre.js) en un modal emergente como el CRM (Carlos, 20-nov-2026: el panel
 * lateral no le daba espacio a la vista previa y hacía scroll horizontal): período (Día, Semana, Mes, Año, Rango)
 * con ‹ Hoy ›, totales que cuentan hacia arriba (y contra el período anterior), barra por método de pago que filtra,
 * bancos, la gráfica por día o por mes que entra al período, filtros y formato (monto por paciente, lista o desglose,
 * nombres, elegir pacientes, ticket o carta), el cierre automático y la vista previa del recibo en vivo. Abajo: copiar
 * el resumen para WhatsApp, abrirlo aparte e imprimir. Solo es un reporte.
 */
const PERIODOS = [
  { valor: 'dia', etiqueta: 'Día', icono: 'calendar-clock' },
  { valor: 'semana', etiqueta: 'Semana', icono: 'calendar-range' },
  { valor: 'mes', etiqueta: 'Mes', icono: 'calendar' },
  { valor: 'anio', etiqueta: 'Año', icono: 'calendar-days' },
  { valor: 'rango', etiqueta: 'Rango', icono: 'filter' },
];
interface Props {
  abierto: boolean;
  op: OpcionesAgenda;
  onCerrar: () => void;
  inicio?: { p: PeriodoCierre; f: string; medico?: number };
}
const pacTxt = (n: number) => `${n} ${n === 1 ? 'paciente' : 'pacientes'}`;

function moverF(p: PeriodoCierre, f: string, dir: number) {
  if (p === 'dia') return sumar(f, dir);
  if (p === 'semana') return sumar(f, 7 * dir);
  if (p === 'mes') return sumarMes(f, dir);
  if (p === 'anio') return `${Number(f.slice(0, 4)) + dir}${f.slice(4)}`;
  return f;
}

function textoResumen(d: Cierre, montos: boolean) {
  const l = [`*${d.titulo}* · ${d.etiqueta}`];
  if (d.filtros.length) l.push(`Solo: ${d.filtros.join(' · ')}`);
  if (d.n !== d.nTodos) l.push(`Selección manual: ${d.n} de ${d.nTodos} cobros`);
  for (const m of d.metodos) {
    l.push(
      d.nombres
        ? `• ${m.nombre} (${m.n}): ${dinero(m.total)}`
        : `• ${m.nombre}: ${pacTxt(m.pac)}${montos ? ` · ${dinero(m.total)}` : ''}`,
    );
    for (const b of m.bancos)
      l.push(
        d.nombres
          ? `   - ${b.nombre} (${b.n}): ${dinero(b.total)}`
          : `   - ${b.nombre}: ${pacTxt(b.pac)}${montos ? ` · ${dinero(b.total)}` : ''}`,
      );
  }
  l.push(
    d.nombres
      ? `*Total: ${dinero(d.total)}* · ${d.n} ${d.n === 1 ? 'cobro' : 'cobros'}`
      : `*${pacTxt(d.pacientes)}* · ${d.n} ${d.n === 1 ? 'cobro' : 'cobros'}${montos ? ` · *Total: ${dinero(d.total)}*` : ''}`,
  );
  return l.join('\n');
}

export function PanelCierre({ abierto, op, onCerrar, inicio }: Props) {
  const verMontos = useAuth().puede('puede_ver_facturas'); // ag-2d: los montos por médico piden «Ver facturas»
  const [f, setF] = useState<FiltroCierre>(() => ({
    p: 'dia',
    f: op.hoy,
    desde: op.hoy,
    hasta: op.hoy,
    metodo: 0,
    medico: 0,
    nombres: true,
    excluir: [],
  }));
  const [fmt, setFmtS] = useState<Formato>(() => ({ ...opcGuardadas(), elegir: false }));
  const setFmt = (c: Partial<Formato>) =>
    setFmtS((a) => {
      const n = { ...a, ...c };
      guardarOpc({ formato: n.formato, montos: n.montos, detalle: n.detalle });
      return n;
    });
  useEffect(() => {
    if (abierto && inicio)
      setF((a) => ({
        ...a,
        p: inicio.p,
        f: inicio.f,
        desde: inicio.f,
        hasta: inicio.f,
        medico: inicio.medico ?? 0,
        excluir: [],
      }));
  }, [abierto, inicio]);
  const poner = (c: Partial<FiltroCierre>) => setF((a) => ({ ...a, excluir: [], ...c }));
  const clave = claveCierre(fmt.elegir ? f : { ...f, excluir: [] });
  const { datos, error, cargando } = useConsulta(clave, () => cierre(clave), { activa: abierto, mantener: true });
  const opc = { formato: fmt.formato, montos: fmt.montos, detalle: fmt.detalle };
  // Imprimir: precarga en el botón y el sello «VALIDADO» cae en su espacio bajo el TOTAL (Auténtico · Moxen); luego sale a la
  // impresora con el mismo sello
  const [sellado, setSellado] = useState(false);
  const doc = useMemo(
    () => (datos ? documentoCierre(datos, opc, false, true, sellado ? 'cae' : false) : ''),
    [datos, fmt, sellado],
  ); // eslint-disable-line react-hooks/exhaustive-deps
  const [imprimiendo, setImprimiendo] = useState(false);
  useEffect(() => {
    setSellado(false);
  }, [clave, fmt.formato, fmt.montos, fmt.detalle]);
  const imprimir = () => {
    if (!datos || imprimiendo) return;
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    setSellado(true);
    setImprimiendo(true);
    window.setTimeout(
      () => {
        imprimirCierre(datos, opc);
        setImprimiendo(false);
        toast('info', 'Enviando el cierre a la impresora…');
      },
      quieto ? 150 : 1100,
    );
  };
  const copiar = async () => {
    if (!datos) return;
    try {
      await copiarTexto(textoResumen(datos, fmt.montos));
      toast('ok', 'Resumen copiado: pégalo en WhatsApp.');
    } catch {
      toast('error', 'No se pudo copiar.');
    }
  };
  const abrirAparte = () => {
    const w = window.open('', '_blank');
    if (w && datos) {
      escribirDoc(w, documentoCierre(datos, opc, true));
    }
  };
  const entrar = (k: string) => poner(k.length === 7 ? { p: 'mes', f: `${k}-01` } : { p: 'dia', f: k });

  return (
    <Modal
      abierto={abierto}
      onCerrar={onCerrar}
      titulo="Recibo de cierre"
      icono="receipt-text"
      tamano="xl"
      subtitulo="Cuánto se cobró en la Agenda, Ventas y el POS"
      pie={
        <>
          <Boton variante="ghost" icono="copy" disabled={!datos} onClick={() => void copiar()}>
            Copiar resumen
          </Boton>
          <div className="ck-modal__foot-r">
            <Boton variante="ghost" icono="external-link" disabled={!datos} onClick={abrirAparte}>
              Abrir
            </Boton>
            <Boton
              variante="primary"
              icono={imprimiendo ? 'stamp' : 'printer'}
              className={CZ.imprimir(imprimiendo)}
              disabled={!datos}
              onClick={imprimir}
            >
              {imprimiendo ? 'Validando…' : 'Imprimir'}
            </Boton>
          </div>
        </>
      }
    >
      <div className={CZ.raiz(!!cargando)}>
        <div className={CZ.control}>
          <PestanasGoo
            className={CZ.periodo}
            etiqueta="Período"
            pestanas={PERIODOS}
            activa={f.p}
            onCambiar={(v) => poner({ p: v as PeriodoCierre })}
          />
          {f.p === 'rango' ? (
            <div className={CZ.rango}>
              <CampoFecha etiqueta="Desde" max={op.hoy} valor={f.desde} onCambiar={(v) => v && poner({ desde: v })} />
              <CampoFecha
                etiqueta="Hasta"
                min={f.desde}
                max={op.hoy}
                valor={f.hasta}
                onCambiar={(v) => v && poner({ hasta: v })}
              />
            </div>
          ) : (
            <div className={CZ.nav}>
              <BotonIcono
                icono="chevron-left"
                etiqueta="Período anterior"
                onClick={() => poner({ f: moverF(f.p, f.f, -1) })}
              />
              <div className={CZ.etiqueta}>
                <b key={datos?.etiqueta}>{datos?.etiqueta ?? '…'}</b>
                <button type="button" className={CZ.hoy} disabled={f.f === op.hoy} onClick={() => poner({ f: op.hoy })}>
                  Hoy
                </button>
              </div>
              <BotonIcono
                icono="chevron-right"
                etiqueta="Período siguiente"
                onClick={() => poner({ f: moverF(f.p, f.f, 1) })}
              />
            </div>
          )}
          {error && !datos ? (
            <p className="hc-err" role="alert">
              {error}
            </p>
          ) : !datos ? (
            <div className="eco-esqueleto" aria-busy="true">
              <i />
              <i />
              <i />
            </div>
          ) : (
            <>
              <Kpis d={datos} montos={fmt.montos} />
              {!datos.nTodos ? (
                <Vacio
                  icono="receipt"
                  titulo="Sin cobros en este período"
                  detalle="Aquí sale lo cobrado en la Agenda, Ventas y el POS en las fechas elegidas."
                />
              ) : (
                <>
                  <Metodos d={datos} montos={fmt.montos} metodo={f.metodo} filtrar={(id) => poner({ metodo: id })} />
                  <Serie d={datos} entrar={entrar} />
                </>
              )}
              {verMontos && <Produccion f={f} filtrar={(medico) => poner({ medico })} />}
              <Filtros f={f} poner={poner} fmt={fmt} setFmt={setFmt} op={op} />
              {fmt.elegir && (
                <Elegir d={datos} fuera={f.excluir} poner={(ids) => setF((a) => ({ ...a, excluir: ids }))} />
              )}
              <Automatico auto={datos.auto} />
            </>
          )}
        </div>
        <Previa
          doc={doc}
          formato={fmt.formato}
          anchoTicket={datos?.papel.ancho ?? 80}
          clave={clave}
          sellado={sellado}
        />
      </div>
    </Modal>
  );
}
