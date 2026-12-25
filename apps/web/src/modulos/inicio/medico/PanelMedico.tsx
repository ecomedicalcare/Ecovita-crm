import type { ReactNode } from 'react';
import type { BloqueDash, DatosDash, MedicoDash, TarjetaMedico } from '@ecovita/shared';
import { Alternar, Boton, Icono, Tarjeta } from '@/kit';
import { Vacio } from '@/components/ecognia/Vacio';
import { useAtender } from '../../consultorio/useAtender';
import { FRASE, FRASE_ICO, REJILLA_MEDICO } from '../clases';
import { FalloBloque, SinInformacion } from '../Estados';
import { ordenDe, oculto } from '../usePanel';
import { fraseMedico } from './frase';
import { MiAgenda, MisCifras, PorFirmarHoy } from './Mias';
import { EnConsulta, PorAtender, Seguimientos } from './Pacientes';

/**
 * Panel del médico (con-5 · docs/plan-consultorio.md §4.2 y §4.3): seis tarjetas con lo suyo, en el orden de «Mi panel».
 * De quién son los datos lo decide la API; «Mías / Todas» solo le sale al superadmin que también es médico.
 */
export function PanelMedico({ d, m, privado, onMios }: { d: DatosDash; m: MedicoDash; privado: boolean; onMios: (mias: boolean) => void }) {
  const { ocupada, atender } = useAtender();
  if (m.sin_ficha) {
    return (
      <Tarjeta libre como="div">
        <Vacio icono="user-round-plus" titulo={d.perfil.propio === 'medico' ? 'Tu usuario no está unido a la ficha de un médico.' : 'Esta vista es la de cada médico.'}
          detalle={d.perfil.propio === 'medico' ? 'Pide que lo vinculen en Médicos, en la ficha del médico, para ver aquí tus pacientes, tus consultas y tu agenda.' : 'Cada médico ve aquí solo lo suyo. Tu usuario no tiene ficha de médico, por eso está vacía.'} />
      </Tarjeta>
    );
  }
  if (![m.atender, m.consulta, m.seguimiento, m.firmar, m.agenda, m.cifras].some(Boolean)) return <SinInformacion />;

  const de = <T,>(titulo: string, b: BloqueDash<T> | null, ver: (x: T) => ReactNode) => (!b ? null : b.ok ? ver(b.d) : <FalloBloque titulo={titulo} error={b.error} />);
  const todos = m.id === null;
  const tarjetas: Record<TarjetaMedico, ReactNode> = {
    med_atender: de('Por atender hoy', m.atender, (l) => <PorAtender l={l} hoy={d.rango.hoy} privado={privado} todos={todos} />),
    med_consulta: de('En consulta', m.consulta, (l) => <EnConsulta l={l} hoy={d.rango.hoy} privado={privado} todos={todos} />),
    med_seguimiento: de('Seguimientos', m.seguimiento, (l) => <Seguimientos l={l} privado={privado} todos={todos} />),
    med_firmar: de('Por firmar', m.firmar, (x) => <PorFirmarHoy x={x} privado={privado} />),
    med_agenda: de('Mi agenda', m.agenda, (x) => <MiAgenda dias={x} todos={todos} />),
    med_cifras: de('Mis cifras', m.cifras, (x) => <MisCifras x={x} todos={todos} />),
  };
  const sig = m.puede.atender ? m.siguiente : null, frase = fraseMedico(m);
  return (
    <>
      {(frase || d.mios.disponible) && (
        <section className={FRASE} aria-label="Resumen de ahora">
          <span className={FRASE_ICO} aria-hidden="true"><Icono n="stethoscope" /></span>
          <p>{frase && <><b>{frase.que}</b>{frase.mas && <> <span>{frase.mas}</span></>}</>}</p>
          <div className="flex flex-wrap items-center gap-2 sm:ms-auto">
          {d.mios.disponible && <Alternar etiqueta="De quién son los datos" valor={d.mios.activo ? 'mias' : 'todas'} onCambiar={(v) => onMios(v === 'mias')}
            opciones={[{ valor: 'mias', etiqueta: 'Mías' }, { valor: 'todas', etiqueta: 'Todas' }]} />}
          {sig && <Boton variante="primary" icono="arrow-right" ocupado={ocupada === sig.cita_id} title={`Sigue ${oculto(privado, sig.nombre, 'nombre')}`} onClick={() => void atender(sig.cita_id)}>Atender siguiente</Boton>}
          </div>
        </section>
      )}
      <div className={REJILLA_MEDICO}>{ordenDe(d).map((k) => tarjetas[k as TarjetaMedico] && <div key={k} className="grid min-w-0">{tarjetas[k as TarjetaMedico]}</div>)}</div>
    </>
  );
}
