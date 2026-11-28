import { BotonIcono, Icono, KpiChispa } from '@/kit';
import { BarrasEstado, MapaCalor, TarjetaGrafica } from '@/kit/graficas';
import { CALOR, DIAS_BOCETO, DIAS_CALOR, HORAS_CALOR, PROXIMAS } from './datos';

/** Capa «Cómo vamos» (plan §1): pulso, gráfica principal + Hoy y el mapa de calor. Montos con •••• en modo privado. */
const serie = DIAS_BOCETO.map((d) => d.v);
const hora = (h: number) => `${h % 12 || 12} ${h < 12 ? 'a. m.' : 'p. m.'}`;
const m = (txt: string, privado: boolean) => (privado ? 'RD$ ••••' : txt);

export function Pulso({ perfil, privado }: { perfil: string; privado: boolean }) {
  const medico = perfil === 'medico';
  return (
    <section className="bd-pulso" aria-label="Pulso del período">
      {medico ? (
        <>
          <KpiChispa etiqueta="Mis pacientes del mes" valor="212" serie={serie} cambio={8} icono="users" />
          <KpiChispa etiqueta="Informes firmados" valor="96" serie={serie.map((v) => v * 0.4)} cambio={12} icono="file-text" />
        </>
      ) : (
        <>
          <KpiChispa etiqueta="Ingresos" valor={m('RD$ 486,300', privado)} serie={serie.map((v, i) => v * 1800 + i * 90)} cambio={11} icono="coins" />
          <KpiChispa etiqueta="Citas" valor="412" serie={serie} cambio={6} icono="calendar-days" />
        </>
      )}
      <KpiChispa etiqueta="Asistencia" valor="91 %" serie={serie.map((v) => 80 + (v % 9))} cambio={2} sufijoCambio=" pts" icono="badge-check" />
      <Bala titulo="Inasistencia" valor={6.8} meta={5} max={15} unidad="%" />
    </section>
  );
}

/** Bullet chart (Stephen Few): la barra del valor, la meta como marca y los rangos bueno / regular / malo detrás. */
function Bala({ titulo, valor, meta, max, unidad }: { titulo: string; valor: number; meta: number; max: number; unidad: string }) {
  const pct = (x: number) => `${(x / max) * 100}%`;
  return (
    <div className="ck-kpic bd-bala">
      <div className="ck-kpic__t">
        <span className="ck-kpic__l"><Icono n="activity" />{titulo}</span>
        <b className="ck-kpic__v">{valor} {unidad}</b>
        <small className="ck-kpic__c is-down"><Icono n="trending-up" /> {(valor - meta).toFixed(1)} pts sobre la meta</small>
      </div>
      <div className="bd-bala__pista" role="img" aria-label={`${titulo}: ${valor}${unidad}; meta ${meta}${unidad}`}>
        <i className="is-bueno" style={{ width: pct(meta) }} /><i className="is-regular" style={{ left: pct(meta), width: pct(meta) }} />
        <b style={{ width: pct(valor) }} />
        <em style={{ left: pct(meta) }} title={`Meta ${meta}${unidad}`} />
      </div>
      <small className="bd-bala__pie"><span>0</span><span>Meta {meta} {unidad}</span><span>{max} {unidad}</span></small>
    </div>
  );
}

export function Principal({ perfil, privado }: { perfil: string; privado: boolean }) {
  const medico = perfil === 'medico';
  return (
    <div className="bd-principal">
      <TarjetaGrafica acciones={<BotonIcono icono="ellipsis" etiqueta="Más opciones de la gráfica" />} clave="boceto:citas" titulo={medico ? 'Mis citas por día' : 'Citas por día'} icono="chart-column"
        sub="Noviembre · la barra clara detrás es octubre">
        {(vista, giro) => (
          <BarrasEstado vista={vista} giro={giro} meta={24} etiqueta="Citas por día" etiquetaPico="Día pico" formato={(v) => `${v} citas`}
            accion={() => ({ texto: 'Ver las citas de ese día', onClick: () => undefined })}
            datos={DIAS_BOCETO.map((d) => ({ clave: d.k, etiqueta: d.etq, valor: d.v, previo: d.prev, nota: d.fuera, desglose: d.desglose, personas: d.equipo }))} />
        )}
      </TarjetaGrafica>
      <Hoy medico={medico} privado={privado} />
    </div>
  );
}

function Hoy({ medico, privado }: { medico: boolean; privado: boolean }) {
  return (
    <article className="ck-card bd-hoy">
      <header className="bd-tarjeta__cab">
        <span className="bd-tarjeta__ico"><Icono n="sun" /></span>
        <div className="bd-tarjeta__tit"><h3>{medico ? 'Mi día' : 'Hoy'}</h3><p>Próximas citas · toca una para abrirla</p></div>
      </header>
      <div className="bd-hoy__cifras">
        <div><b>18</b><span>citas hoy</span></div>
        <div><b>7</b><span>por atender</span></div>
        {!medico && <div><b>{m('RD$ 38,200', privado)}</b><span>cobrado hoy</span></div>}
        {medico && <div><b>4</b><span>por firmar</span></div>}
      </div>
      <ol className="bd-hoy__lista">
        {PROXIMAS.map((c) => (
          <li key={c.h}>
            <button type="button" className="bd-cita">
              <b>{c.h}</b>
              <span className="bd-cita__t"><strong>{privado ? 'Paciente ••••' : c.p}</strong><small>{c.e}</small></span>
              <span className={`bd-est is-${c.est.replace(' ', '-')}`}>{c.est}</span>
            </button>
          </li>
        ))}
      </ol>
    </article>
  );
}

export function TarjetaCalor() {
  return (
    <TarjetaGrafica acciones={<BotonIcono icono="ellipsis" etiqueta="Más opciones de la gráfica" />} clave="boceto:calor" titulo="Mapa de calor de la agenda" icono="flame" sub="Qué días y horas se llena · noviembre">
      {(vista, giro) => (
        <MapaCalor vista={vista} giro={giro} etiqueta="Citas por día y hora" etiquetaPico="Hora pico" formato={(v) => `${v} citas`}
          filas={DIAS_CALOR} columnas={HORAS_CALOR.map(hora)} ejeColumnas={HORAS_CALOR.map((h) => `${h % 12 || 12}${h < 12 ? 'a' : 'p'}`)} valores={CALOR}
          detalle={(f, c) => {
            const v = CALOR[f]?.[c] ?? 0;
            return { desglose: [{ n: 'Sonografía', v: Math.ceil(v * 0.45) }, { n: 'Doppler', v: Math.ceil(v * 0.3) }, { n: 'EKG', v: Math.floor(v * 0.25) }],
              accion: { texto: 'Ver la agenda de ese bloque', onClick: () => undefined } };
          }} />
      )}
    </TarjetaGrafica>
  );
}
