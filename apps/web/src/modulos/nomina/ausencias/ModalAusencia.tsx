import { useEffect, useState } from 'react';
import { CON_SUBSIDIO, DIAS_LICENCIA, NOMBRE_AUSENCIA, TIPOS_AUSENCIA, ausenciaSchema, sumarDiasF, type AusenciaFila, type TipoAusencia } from '@ecovita/shared';
import { Alternar, Boton, Campo, CampoControl, Modal, Seleccion, Apilado, useErrores, useCambios } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { Aviso } from '@/components/ecognia/Bloques';
import { Casilla } from '@/components/ecognia/Chips';
import { useConsulta } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import { claveSaldoAus, contarDiasAus, guardarAusencia, saldoAus } from '../api';
import { APOYO, BLOQUE, CAMPOS } from '../clases';
import { dia } from '../textos';
import { hacer, hoyRD } from '../novedades/comun';
import { ElegirEmpleado } from '../novedades/ElegirEmpleado';

/**
 * Registrar o editar una ausencia (nom-8v §5). Con el empleado elegido se ve su saldo de vacaciones; los días laborables
 * se cuentan solos con el calendario del centro (D3). Las licencias de ley sugieren el «hasta» (◐ CT art. 54).
 */
type Form = { empleado: { id: number; nombre: string } | null; tipo: TipoAusencia; desde: string; hasta: string; porHoras: boolean; horas: string;
  con_goce: boolean; hospitalizado: boolean; motivo: string };
const VACIO = (): Form => ({ empleado: null, tipo: 'vacaciones', desde: hoyRD(), hasta: hoyRD(), porHoras: false, horas: '', con_goce: true, hospitalizado: false, motivo: '' });
const deFila = (a: AusenciaFila): Form => ({ empleado: { id: a.empleado_id, nombre: a.empleado }, tipo: a.tipo, desde: a.desde, hasta: a.hasta,
  porHoras: a.horas !== null, horas: a.horas === null ? '' : String(a.horas), con_goce: a.con_goce, hospitalizado: a.hospitalizado, motivo: a.motivo ?? '' });

/** Sugiere el último día de una licencia de ley: los laborables se cuentan sin domingos; la maternidad, corrida. */
function sugerirHasta(tipo: TipoAusencia, desde: string): string | null {
  const l = DIAS_LICENCIA[tipo];
  if (!l) return null;
  if (l.corridos) return sumarDiasF(desde, l.dias - 1);
  let f = desde, n = 0;
  for (;;) { if (new Date(`${f}T12:00:00Z`).getUTCDay() !== 0) n++; if (n >= l.dias) return f; f = sumarDiasF(f, 1); }
}

export function ModalAusencia({ a, onCerrar }: { a: AusenciaFila | 'nueva' | null; onCerrar: () => void }) {
  const [f, setF] = useState<Form>(VACIO);
  const [err, setErr] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [dias, setDias] = useState<number | null>(null);
  useEffect(() => { if (a) { setF(a === 'nueva' ? VACIO() : deFila(a)); setErr(null); e.limpiar(); } }, [a]);
  const pon = (x: Partial<Form>) => { setF((v) => ({ ...v, ...x })); setErr(null); };
  const eid = f.empleado?.id ?? 0;
  const { datos: s } = useConsulta(claveSaldoAus(eid), () => saldoAus(eid), { activa: eid > 0 });
  const horas = f.tipo === 'permiso' && f.porHoras;
  useEffect(() => {
    if (!a || horas || !f.desde || f.hasta < f.desde) { setDias(null); return; }
    let vivo = true;
    void contarDiasAus(f.desde, f.hasta).then((r) => { if (vivo) setDias(r.dias); }).catch(() => undefined);
    return () => { vivo = false; };
  }, [a, f.desde, f.hasta, horas]);
  const cambiarTipo = (tipo: TipoAusencia) => {
    const h = sugerirHasta(tipo, f.desde);
    pon({ tipo, hasta: h ?? f.hasta, porHoras: false, con_goce: tipo === 'permiso' ? f.con_goce : !CON_SUBSIDIO.includes(tipo) });
  };
  const e = useErrores(() => ausenciaSchema.safeParse({ id: a && a !== 'nueva' ? a.id : undefined, empleado_id: eid, tipo: f.tipo, desde: f.desde,
      hasta: horas ? f.desde : f.hasta, horas: horas ? Number(f.horas) || 0 : null, con_goce: f.con_goce, hospitalizado: f.hospitalizado, motivo: f.motivo || null }));
  const cambios = useCambios(f, !!a);
  const guardar = async () => {
    if (ocupado) return;
    const d = e.validar();
    if (!d) return;
    setOcupado(true);
    if (await hacer(() => guardarAusencia(d))) onCerrar();
    setOcupado(false);
  };
  const editando = !!a && a !== 'nueva';
  const libre = s ? s.disponible - s.pendientes : null;
  return (
    <Modal abierto={!!a} onCerrar={onCerrar} antesDeCerrar={cambios.preguntar} tamano="lg" icono="plane" titulo={editando ? 'Editar ausencia' : 'Nueva ausencia'}
      subtitulo="Queda por aprobar: la aprueba otra persona."
      pie={<><Boton onClick={cambios.cerrarCon(onCerrar)}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar ausencia</Boton></>}>
      <Apilado como="form" noValidate onSubmit={(x) => { x.preventDefault(); void guardar(); }}>
        <div className={CAMPOS}>
          <CampoControl etiqueta="Empleado *" ancho {...e.para('empleado_id')}><ElegirEmpleado nombre={f.empleado?.nombre ?? ''} fijo={editando} sinPropio elegir={(e) => pon({ empleado: e })} /></CampoControl>
          <CampoControl etiqueta="Tipo *" {...e.para('tipo')}><Seleccion valor={f.tipo} onCambiar={(v) => cambiarTipo(v as TipoAusencia)} opciones={[...TIPOS_AUSENCIA.map((t) => ({ valor: String(t), etiqueta: NOMBRE_AUSENCIA[t] }))]} /></CampoControl>
          {f.tipo === 'permiso' && <CampoControl etiqueta="Se pide" {...e.para('porHoras')}><Alternar etiqueta="Por días o por horas" valor={f.porHoras ? 'horas' : 'dias'}
            onCambiar={(v) => pon({ porHoras: v === 'horas', hasta: f.desde })} opciones={[{ valor: 'dias', etiqueta: 'Por días' }, { valor: 'horas', etiqueta: 'Por horas' }]} /></CampoControl>}
          <CampoControl etiqueta={horas ? 'Día *' : 'Desde *'} {...e.para('desde')}><Campo type="date"  value={f.desde}
            onChange={(x) => { const d = x.target.value; pon({ desde: d, hasta: sugerirHasta(f.tipo, d) ?? (f.hasta < d || horas ? d : f.hasta) }); }} /></CampoControl>
          {horas ? <CampoControl etiqueta="Horas *" {...e.para('horas')}><Campo type="number" inputMode="decimal" min={0.5} max={12} step={0.5} claseEntrada="tabular-nums" value={f.horas} onChange={(x) => pon({ horas: x.target.value })} /></CampoControl>
            : <CampoControl etiqueta="Hasta *" ayuda={dias !== null ? `${dias} día(s) laborable(s)` : undefined} {...e.para('hasta')}><Campo type="date"  min={f.desde} value={f.hasta} onChange={(x) => pon({ hasta: x.target.value })} /></CampoControl>}
          {f.tipo === 'permiso' && <CampoControl etiqueta="Sueldo" {...e.para('con_goce')}><Alternar etiqueta="Con o sin goce de sueldo" valor={f.con_goce ? 'con' : 'sin'}
            onCambiar={(v) => pon({ con_goce: v === 'con' })} opciones={[{ valor: 'con', etiqueta: 'Con goce' }, { valor: 'sin', etiqueta: 'Sin goce' }]} /></CampoControl>}
          <CampoControl etiqueta="Motivo" ancho {...e.para('motivo')}><Campo maxLength={300} placeholder="Viaje familiar, cita médica, certificado del médico…" value={f.motivo} onChange={(x) => pon({ motivo: x.target.value })} /></CampoControl>
        </div>
        {CON_SUBSIDIO.includes(f.tipo) && <div className="flex flex-col gap-2">
          <Casilla checked={f.con_goce} onCheckedChange={(v) => pon({ con_goce: v === true })} etiqueta="El centro completa el salario"
            ayuda={f.tipo === 'enfermedad' ? 'Si no, el centro paga los 3 primeros días y desde el 4.º lo cubre el subsidio del SFS.' : 'Si no, el subsidio del SFS cubre la licencia.'} />
          {f.tipo === 'enfermedad' && <Casilla checked={f.hospitalizado} onCheckedChange={(v) => pon({ hospitalizado: v === true })} etiqueta="Hospitalizado"
            ayuda="El subsidio del SFS es del 40 % hospitalizado y del 60 % ambulatorio." />}
        </div>}
        {f.tipo === 'permiso' && !f.con_goce && <p className={APOYO}>Se descuenta en la quincena con el salario diario (mensual ÷ 23.83){horas ? '; la hora es el diario ÷ 8' : ''}.</p>}
        {f.tipo === 'vacaciones' && <p className={APOYO}>Se pagan en la quincena anterior a la salida (CT art. 181) y se restan del salario de los días que descansa.</p>}
        {f.tipo === 'vacaciones' && s && (
          <div className={cn(BLOQUE, 'p-4')} aria-live="polite">
            <b>Saldo de vacaciones: {libre} día(s) libres{s.pendientes ? ` (${s.pendientes} ya pedidos por aprobar)` : ''}</b>
            {s.periodos.map((p) => (
              <span key={p.numero} className={APOYO}>Período {p.numero} ({dia(p.trabajadoDesde)} al {dia(p.trabajadoHasta)}): {p.derecho} de derecho, {p.tomados} tomados, quedan {p.saldo}
                {p.estado === 'ganandose' ? ' · proporcional del primer año' : p.estado === 'vencido' ? ` · venció el ${dia(p.vence)}` : ''}</span>))}
            {!s.periodos.length && <span className={APOYO}>Todavía no tiene días: entró el {dia(s.ingreso)}.</span>}
            {s.avisos.map((t) => <Insignia key={t} tono="aviso" className="self-start">{t}</Insignia>)}
          </div>
        )}
        {(err ?? e.general(["con_goce", "desde", "empleado_id", "hasta", "horas", "motivo", "porHoras", "tipo"])) && <Aviso tono="peligro">{err ?? e.general(["con_goce", "desde", "empleado_id", "hasta", "horas", "motivo", "porHoras", "tipo"])}</Aviso>}
      </Apilado>
    </Modal>
  );
}
