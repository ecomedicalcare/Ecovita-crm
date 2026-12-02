import { MAS } from './clases';
import { METODOS_COBRO } from '@ecovita/shared';
import { useEffect, useState } from 'react';
import type { FormatoCierre } from './recibo';
import type { OpcionesAgenda } from '@ecovita/shared';
import { Alternar, Boton, Icono, toast } from '@/kit';
import { Lista } from '@/components/ecognia/Campos';
import { CampoHora } from '@/components/ecognia/CamposTiempo';
import { NotaCampo } from '@/components/ecognia/Bloques';
import { Opcional } from '../cita/Opcional';
import { enviar, type AutoCierre, type FiltroCierre } from '../api';
import { esCaja, ponerCaja } from './auto';
import '@/kit/estilos/modulos/agenda.css';

/** «Filtros y formato» y «Cierre automático» del recibo de cierre (agenda-cierre.js), plegables como en el CRM. */
export interface Formato {
  montos: boolean;
  detalle: boolean;
  formato: FormatoCierre;
  elegir: boolean;
}
interface Props {
  f: FiltroCierre;
  poner: (c: Partial<FiltroCierre>) => void;
  fmt: Formato;
  setFmt: (c: Partial<Formato>) => void;
  op: OpcionesAgenda;
}

export function Filtros({ f, poner, fmt, setFmt, op }: Props) {
  return (
    <details className={MAS.raiz} open>
      <summary className={MAS.titulo}>
        <Icono n="filter" /> Filtros y formato
      </summary>
      <div className={MAS.campos}>
        <Lista
          etiqueta="Método de pago"
          opciones={[
            { valor: '0', etiqueta: 'Todos' },
            ...METODOS_COBRO.map(([k, n], i) => ({ valor: String(i + 1), etiqueta: n })),
          ]}
          valor={String(f.metodo)}
          onCambiar={(v) => poner({ metodo: Number(v) })}
        />
        <Lista
          etiqueta="Médico"
          opciones={[
            { valor: '0', etiqueta: 'Todos' },
            ...op.medicos.map((m) => ({ valor: String(m.id), etiqueta: `${m.titulo} ${m.nombre} ${m.apellido}` })),
          ]}
          valor={String(f.medico)}
          onCambiar={(v) => poner({ medico: Number(v) })}
        />
        <div className="col-span-full flex flex-col divide-y divide-border">
          <Opcional etiqueta="Monto de cada paciente" marcado={fmt.montos} onCambiar={(v) => setFmt({ montos: v })} />
          <Opcional
            etiqueta={f.nombres ? 'Lista de pacientes' : f.p === 'anio' ? 'Desglose por mes' : 'Desglose por día'}
            marcado={fmt.detalle}
            deshabilitado={!f.nombres && f.p === 'dia'}
            onCambiar={(v) => setFmt({ detalle: v })}
          />
          <Opcional
            etiqueta="Nombres de pacientes"
            detalle={
              f.nombres ? undefined : 'Sin nombres: el recibo dice cuántos pacientes pagaron con cada método y banco.'
            }
            marcado={f.nombres}
            onCambiar={(v) => poner({ nombres: v })}
          />
          <Opcional etiqueta="Elegir pacientes" marcado={fmt.elegir} onCambiar={(v) => setFmt({ elegir: v })} />
        </div>
        <Alternar
          className="col-span-full justify-self-start"
          etiqueta="Formato de impresión"
          valor={fmt.formato}
          onCambiar={(v) => setFmt({ formato: v as FormatoCierre })}
          opciones={[
            { valor: 'ticket', etiqueta: 'Ticket', icono: 'receipt' },
            { valor: 'media', etiqueta: 'Media carta', icono: 'file' },
            { valor: 'carta', etiqueta: 'Carta', icono: 'file-text' },
          ]}
        />
      </div>
    </details>
  );
}

export function Automatico({ auto }: { auto: AutoCierre }) {
  const [a, setA] = useState(auto);
  const [caja, setCaja] = useState(esCaja);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => setA(auto), [auto]);
  const guardar = async () => {
    setOcupado(true);
    try {
      const r = await enviar<{ ok: true; msg: string; auto: AutoCierre }>('cierre_auto', {
        activo: a.activo,
        hora: a.hora,
        montos: a.montos,
      });
      if (r.auto.activo && !caja) {
        ponerCaja(true);
        setCaja(true);
      }
      toast('ok', r.msg);
    } catch (e) {
      toast('error', e instanceof Error ? e.message : 'No se pudo guardar.');
    } finally {
      setOcupado(false);
    }
  };
  return (
    <details className={MAS.raiz}>
      <summary className={MAS.titulo}>
        <Icono n="alarm-clock" /> Cierre automático{' '}
        <span className={MAS.estado(!!auto.activo && caja)}>
          {auto.activo
            ? caja
              ? `· ${auto.hora} en este equipo`
              : `· ${auto.hora} (este equipo no imprime)`
            : '· apagado'}
        </span>
      </summary>
      <NotaCampo className="pt-2">
        A la hora indicada se imprime solo el cierre del día, una vez, en los equipos marcados como caja (con la Agenda
        abierta).
      </NotaCampo>
      <div className={MAS.campos}>
        <CampoHora
          etiqueta="Hora"
          deshabilitado={!a.configurar}
          valor={a.hora}
          onCambiar={(v) => setA({ ...a, hora: v })}
        />
        <div className="col-span-full flex flex-col divide-y divide-border">
          <Opcional
            etiqueta="Activo"
            marcado={a.activo}
            deshabilitado={!a.configurar}
            onCambiar={(v) => setA({ ...a, activo: v })}
          />
          <Opcional
            etiqueta="Con monto por paciente"
            marcado={a.montos}
            deshabilitado={!a.configurar}
            onCambiar={(v) => setA({ ...a, montos: v })}
          />
          <Opcional
            etiqueta="Este equipo es la caja"
            marcado={caja}
            onCambiar={(v) => {
              ponerCaja(v);
              setCaja(v);
            }}
          />
        </div>
      </div>
      {a.configurar ? (
        <Boton tamano="sm" icono="check" disabled={ocupado} onClick={() => void guardar()}>
          Guardar
        </Boton>
      ) : (
        <NotaCampo>Para cambiar la hora hace falta el permiso «Configurar el sistema».</NotaCampo>
      )}
    </details>
  );
}
