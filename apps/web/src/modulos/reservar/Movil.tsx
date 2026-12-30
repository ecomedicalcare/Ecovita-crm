import { t, hora } from './idioma';
import { useState } from 'react';
import { BarraMovil, BotonFijo } from '@/components/ecognia/BarraMovil';
import { moneyCorto } from '@/kit/formato';
import { diaCorto, deIso } from './fechas';
import { PASOS, type Reserva } from './useReserva';
import { AccionPrincipal } from './Accion';
import { HojaCita } from './HojaCita';
import { LogoClinica } from './CabeceraReserva';
import type { ClinicaReserva } from './clinica';

/** res-3: barra de arriba del celular con «Atrás» al paso anterior, el paso y la clínica (BarraMovil del kit). */
export function BarraMovilReserva({ r, clinica }: { r: Reserva; clinica: ClinicaReserva }) {
  return (
    <BarraMovil
      className="-mx-4 -mt-4 sm:-mx-6 sm:-mt-6 sm:px-6"
      titulo={t(PASOS[r.paso])}
      subtitulo={clinica.nombre || t('Reserva de citas')}
      // res-5 (C2): el logo chico de la clínica, para que el paciente vea dónde reserva
      logo={<LogoClinica clinica={clinica} chico />}
      atras={{ onClick: r.volver, oculto: r.paso === 0, disabled: r.enviando }}
    />
  );
}

/** Lo elegido hasta ahora, en una línea, para el botón fijo del celular. */
function mini(r: Reserva): [string, string] {
  const s = r.servicio;
  if (r.fecha && r.hora)
    return [
      `${diaCorto(r.fecha)} ${deIso(r.fecha).getDate()} · ${hora(r.hora)}`,
      r.duracion ? `${r.duracion} min` : '',
    ];
  return [
    r.mas.length ? t('{n} estudios', { n: r.mas.length + 1 }) : (s?.nombre ?? r.estudio.trim()),
    r.precio ? moneyCorto(r.precio) : '',
  ];
}

/** res-3: botón fijo abajo en el celular con el mini resumen (BotonFijo del kit); res-5: al tocar el resumen se abre la hoja. */
export function BotonFijoReserva({ r }: { r: Reserva }) {
  const [hoja, setHoja] = useState(false);
  const elegido = !!(r.servicio || r.estudio.trim());
  return (
    <>
      <BotonFijo
        resumen={elegido ? mini(r) : undefined}
        verResumen={elegido ? () => setHoja(true) : undefined}
        ver={t('Ver')}
        atras={r.paso > 0 ? { onClick: r.volver, disabled: r.enviando } : undefined}
      >
        <AccionPrincipal r={r} className="h-14 flex-1" enBoton />
      </BotonFijo>
      <HojaCita r={r} abierta={hoja} cambiar={setHoja} />
    </>
  );
}
