import { diaCorto, h12 } from './util';
import { ESP } from './clasesPaneles';
import { useState } from 'react';
import { esperaSchema, type OpcionesAgenda } from '@ecovita/shared';
import { Alternar, Boton, BotonIcono, Panel, Vacio, abrirMenu, hace, toast, useCambios, useErrores } from '@/kit';
import { Seleccion, Campo } from '@/components/ecognia/Campos';
import { NotaCampo } from '@/components/ecognia/Bloques';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_ESPERA, enviar, listaEspera, type EnEspera } from './api';

/**
 * Lista de espera (agenda-r12 del CRM): quién quiere un hueco antes, con su preferencia. Agendar abre la cita con sus
 * datos y la marca como agendada; también contactado / descartar. Antes vivía en el panel lateral; ahora es un panel aparte.
 */
const PREF: Record<string, string> = { cualquiera: 'Cualquier hora', manana: 'Mañana', tarde: 'Tarde' };
const VACIO = { nombre: '', telefono: '', email: '', estudio: '', medico_id: '', preferencia: 'cualquiera', notas: '' };
interface Props {
  abierto: boolean;
  op: OpcionesAgenda;
  onCerrar: () => void;
  agendar: (e: EnEspera) => void;
}

export function ListaEspera({ abierto, op, onCerrar, agendar }: Props) {
  const { datos, error } = useConsulta(CLAVE_ESPERA, listaEspera, { activa: abierto, cadaMs: 60_000 });
  const [form, setForm] = useState<typeof VACIO | null>(null);
  const [ocupado, setOcupado] = useState(false);
  // FRM-006: la regla de shared bajo cada campo, un solo envío y aviso antes de perder lo escrito
  const errores = useErrores(() => esperaSchema.safeParse(form ?? VACIO));
  const cambios = useCambios(form, !!form);
  const cancelar = () => void cambios.preguntar().then((ok) => ok && (setForm(null), errores.limpiar()));
  const estado = async (e: EnEspera, est: string) => {
    try {
      toast('ok', (await enviar('espera_estado', { id: e.id, estado: est })).msg);
    } catch (x) {
      toast('error', (x as Error).message);
    }
  };
  const guardar = async () => {
    if (!form || ocupado || !errores.validar()) return;
    setOcupado(true);
    try {
      toast('ok', (await enviar('espera_guardar', { ...form, medico_id: Number(form.medico_id) || null })).msg);
      setForm(null);
      errores.limpiar();
    } catch (x) {
      toast('error', (x as Error).message);
    } finally {
      setOcupado(false);
    }
  };
  const v = (k: keyof typeof VACIO) => {
    const e = errores.para(k);
    return {
      value: form?.[k] ?? '',
      onChange: (x: { target: { value: string } }) => {
        setForm((a) => a && { ...a, [k]: x.target.value });
        e.onCambio();
      },
      error: e.error,
      onBlur: e.onSalir,
    };
  };
  const ls = datos ?? [];
  return (
    <Panel
      abierto={abierto}
      onCerrar={() => void cambios.preguntar().then((ok) => ok && (setForm(null), onCerrar()))}
      antetitulo="Agenda"
      iconoAntetitulo="hourglass"
      nombre="Lista de espera"
      meta={
        <span>
          {ls.length} persona{ls.length === 1 ? '' : 's'} esperando un hueco
        </span>
      }
      pie={
        !form && op.perm.crear ? (
          <Boton variante="primary" icono="user-plus" onClick={() => setForm(VACIO)}>
            Agregar a la lista
          </Boton>
        ) : undefined
      }
    >
      {form && (
        <section className={ESP.form}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo etiqueta="Nombre y apellido" obligatorio maxLength={160} autoFocus {...v('nombre')} />
            <Campo etiqueta="Teléfono" type="tel" inputMode="tel" autoComplete="tel" maxLength={30} placeholder="809-000-0000" {...v('telefono')} />
            <Campo etiqueta="Correo" type="email" maxLength={160} placeholder="Opcional" {...v('email')} />
            <Campo etiqueta="Estudio que necesita" list="agEspEstudios" maxLength={255} {...v('estudio')} />
            <datalist id="agEspEstudios">
              {op.estudios.map((x) => (
                <option key={x.id} value={x.nombre} />
              ))}
            </datalist>
            <Seleccion
              etiqueta="Médico"
              className="sm:col-span-2"
              opciones={[
                { valor: '0', etiqueta: 'Cualquier médico' },
                ...op.medicos.map((m) => ({ valor: String(m.id), etiqueta: `${m.titulo} ${m.nombre} ${m.apellido}` })),
              ]}
              valor={form.medico_id || '0'}
              onCambiar={(x) => setForm({ ...form, medico_id: x === '0' ? '' : x })}
            />
          </div>
          <Alternar
            etiqueta="Preferencia"
            valor={form.preferencia}
            onCambiar={(x) => setForm({ ...form, preferencia: x })}
            opciones={Object.entries(PREF).map(([k, l]) => ({ valor: k, etiqueta: l }))}
          />
          <Campo etiqueta="Notas" placeholder="Opcional" maxLength={500} {...v('notas')} />
          <div className={ESP.acciones}>
            <Boton onClick={cancelar}>Cancelar</Boton>
            <Boton variante="primary" icono="check" ocupado={ocupado} onClick={() => void guardar()}>
              Guardar
            </Boton>
          </div>
        </section>
      )}
      {error && !datos ? (
        <NotaCampo tono="peligro">{error}</NotaCampo>
      ) : !ls.length && !form ? (
        <Vacio
          icono="hourglass"
          titulo="Nadie en espera"
          detalle="Cuando un paciente quiera un hueco antes, agrégalo aquí o marca «lista de espera» al agendar su cita."
        />
      ) : (
        <ul className={ESP.lista}>
          {ls.map((e) => (
            <li key={e.id} className={ESP.item}>
              <div className={ESP.texto}>
                <b>
                  {e.nombre}
                  {e.estado === 'contactado' && <span className={ESP.contactado}> · contactado</span>}
                </b>
                <small>{[e.estudio, e.medico, PREF[e.preferencia]].filter(Boolean).join(' · ')}</small>
                <small>
                  {[
                    e.cita_fecha && `Tiene cita el ${diaCorto(e.cita_fecha.slice(0, 10))} · ${h12(e.cita_fecha.slice(11, 16))}`,
                    e.creado && `en espera desde ${hace(e.creado)}`,
                    e.estado === 'contactado' && 'contactado',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
                {e.notas && <small className="text-muted-foreground">{e.notas}</small>}
              </div>
              <div className={ESP.botones}>
                {op.perm.crear && (
                  <Boton variante="soft" tamano="sm" icono="calendar-plus" onClick={() => agendar(e)}>
                    Agendar
                  </Boton>
                )}
                <BotonIcono
                  icono="ellipsis-vertical"
                  etiqueta="Más acciones"
                  onClick={(x) =>
                    abrirMenu(x.currentTarget, [
                      !!e.telefono && { ico: 'phone', txt: `Llamar · ${e.telefono}`, href: `tel:${e.telefono}` },
                      e.estado !== 'contactado' && {
                        ico: 'phone',
                        txt: 'Marcar como contactado',
                        fn: () => void estado(e, 'contactado'),
                      },
                      e.estado === 'contactado' && {
                        ico: 'rotate-ccw',
                        txt: 'Volver a «esperando»',
                        fn: () => void estado(e, 'esperando'),
                      },
                      { ico: 'x', txt: 'Quitar de la lista', fn: () => void estado(e, 'descartado'), danger: true },
                    ])
                  }
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      <NotaCampo tono="info">Los avisos automáticos cuando se libera un hueco llegan con los recordatorios.</NotaCampo>
    </Panel>
  );
}
