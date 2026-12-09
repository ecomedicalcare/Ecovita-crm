import { memo, useCallback } from 'react';
import type { ResumenMedicos } from '@ecovita/shared';
import { Icono, Leyenda, ListaBarras, type Cifra, nf, usePaleta } from '@/kit';
import { DIAS_SEMANA, MapaCalor, TarjetaGrafica, calendarioSemanas } from '@/kit/graficas';
import { Grafica } from '@/kit/graficas/Grafica';
import { enCrm } from './api';

/**
 * Pulso del cuerpo médico en el panel «Resumen» (receta de la plantilla de página, Carlos, 9-dic-2026): la gráfica
 * principal es el mapa de calor de consultas por día (2D·3D); debajo, de dos en dos, consultas por médico y médicos
 * por especialidad, y lo que falta firmar con las evaluaciones pendientes por empresa.
 */
const Especialidades = memo(function Especialidades({ d, colores }: { d: ResumenMedicos['porEspecialidad']; colores: string[] }) {
  const top = d.slice(0, 6), resto = d.slice(6).reduce((a, x) => a + x.n, 0);
  const items = [...top.map((x, i) => ({ etiqueta: x.nombre, valor: nf(x.n), color: colores[i % colores.length]! })),
    ...(resto ? [{ etiqueta: 'Otras', valor: nf(resto), color: colores[colores.length - 1]! }] : [])];
  const cfg = useCallback(() => ({ type: 'doughnut' as const, data: { labels: items.map((x) => x.etiqueta),
    datasets: [{ data: [...top.map((x) => x.n), ...(resto ? [resto] : [])], backgroundColor: items.map((x) => x.color), borderWidth: 0 }] },
    options: { cutout: '68%', plugins: { legend: { display: false } } } }), [items, top, resto]);
  if (!top.length) return <p className="m-0 text-sm text-muted-foreground">Aún no hay médicos activos.</p>;
  return <><Grafica cfg={cfg} alto={170} etiqueta="Médicos activos por especialidad" /><Leyenda items={items} /></>;
});

export function PulsoMedicos({ d, verSinFirma }: { d: ResumenMedicos | undefined; verSinFirma: () => void }) {
  const pal = usePaleta();
  if (!d) return <div className="ck-card ck-pulse" aria-busy="true"><div className="eco-esqueleto"><i /><i /><i /></div></div>;
  const k = d.kpi, cal = calendarioSemanas(d.dias), conEmp = d.empresas.length > 0;
  const pend = [
    { clave: 'firma', etiqueta: 'Médicos sin firma o sello', n: k.sinDocumentos, onClick: verSinFirma, icono: 'signature' },
    { clave: 'eval', etiqueta: 'Evaluaciones sin firmar', n: k.evaluaciones, a: enCrm.evaluaciones('?estado=borrador'), icono: 'file-text' },
    { clave: 'notas', etiqueta: 'Notas de evolución sin firmar', n: k.notas, a: '/notas-evolucion', icono: 'notebook-pen' },
    ...(k.sinUsuario ? [{ clave: 'usr', etiqueta: 'Médicos sin usuario', n: k.sinUsuario, icono: 'user-round-x' }] : []),
  ];
  return (
    <div className="ck-card ck-pulse">
      <TarjetaGrafica clave="md:calor" className="ck-resumen__ancha" icono="flame" titulo="Consultas por día"
        sub={`Últimas 5 semanas · hoy ${nf(k.consultasHoy)} consulta(s) y ${nf(k.citasHoy)} cita(s)`}>
        {(v, giro) => <MapaCalor vista={v} giro={giro} etiqueta="Consultas por día de la semana y semana" etiquetaPico="Día pico"
          formato={(n) => `${nf(n)} ${n === 1 ? 'consulta' : 'consultas'}`} filas={DIAS_SEMANA} columnas={cal.columnas} ejeColumnas={cal.eje} pasoColumnas={1} valores={cal.valores} />}
      </TarjetaGrafica>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Consultas por médico · 30 días</span>
        <ListaBarras etiqueta="Consultas por médico" vacio="Sin consultas en 30 días."
          filas={d.actividad.map((a) => ({ clave: a.id, etiqueta: a.nombre, n: a.n, texto: nf(a.n), a: `/medicos/${a.id}`, titulo: 'Abrir su ficha',
            extra: a.hoy > 0 ? <span className="ck-tag ck-tag--info flex-none">{a.hoy} hoy</span> : undefined }))} />
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Médicos por especialidad</span>
        <Especialidades d={d.porEspecialidad} colores={pal.series} />
      </div>
      <div className={`ck-pulse__cell${conEmp ? '' : ' ck-resumen__ancha'}`}>
        <span className="ck-lbl">Pendientes de firma</span>
        <ListaBarras etiqueta="Pendientes de firma" vacio="Nada pendiente."
          filas={pend.map((p) => ({ ...p, texto: nf(p.n), color: p.n ? 'var(--color-aviso)' : undefined,
            etiqueta: <><Icono n={p.icono} /> {p.etiqueta}</> }))} />
      </div>
      {conEmp && <div className="ck-pulse__cell">
        <span className="ck-lbl">Evaluaciones sin firmar por empresa</span>
        <ListaBarras etiqueta="Evaluaciones sin firmar por empresa" vacio=""
          filas={d.empresas.map((e) => ({ clave: e.id, etiqueta: <><Icono n="building-2" /> {e.nombre}</>, n: e.pend, texto: nf(e.pend), a: enCrm.evaluaciones(`?empresa=${e.id}&estado=borrador`) }))} />
      </div>}
    </div>
  );
}

/** Cifras de la franja de arriba: «Sin firma o sello» filtra el directorio; consultas hoy lleva su mini gráfica. */
export function cifrasMedicos(d: ResumenMedicos | undefined, verSinFirma: () => void): Cifra[] {
  const k = d?.kpi, n = (x: number | undefined) => (x === undefined ? '—' : nf(x));
  return [
    { icono: 'stethoscope', etiqueta: 'Médicos activos', valor: n(k?.activos), titulo: k ? `${nf(k.activos)} de ${nf(k.total)} en total` : undefined },
    { icono: 'activity', etiqueta: 'Consultas hoy', valor: n(k?.consultasHoy), serie: d?.dias.map((x) => x.n) },
    { icono: 'calendar-heart', etiqueta: 'Citas hoy', valor: n(k?.citasHoy) },
    { icono: 'signature', etiqueta: 'Sin firma o sello', valor: n(k?.sinDocumentos), onClick: verSinFirma },
  ];
}
