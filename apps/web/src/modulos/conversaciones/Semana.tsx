import { Cargando, Modal, TarjetasCifra, cambioCifra } from '@/kit';
import { Vacio } from '@/components/ecognia/Vacio';
import { Pares } from '@/components/ecognia/Bloques';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { duracion } from './fechas';

const contra = (a: number, b: number, inv = false) => (b ? cambioCifra(Math.round(((a - b) / b) * 100), { sufijo: ' contra la semana anterior', inv }) : undefined);

/** Ronda 3 · Los últimos 7 días: cuánto se tarda en contestar, cuántas citas salieron y cuántas resolvió sola la recepcionista. */
export function Semana({ onCerrar }: { onCerrar: () => void }) {
  const { datos: s, error, recargar } = useConsulta(api.CLAVE_SEMANA, api.semana);
  const citas = s ? s.citas_clinica + s.citas_recepcionista : 0;
  return (
    <Modal abierto onCerrar={onCerrar} titulo="Cifras de la semana" subtitulo="Los últimos 7 días" icono="chart-column">
      {!s ? (error ? <Vacio caso="error" titulo="No se pudieron cargar las cifras" detalle={error} onReintentar={() => void recargar()} /> : <Cargando />)
        : <div className="flex flex-col gap-6">
          <TarjetasCifra etiqueta="Conversaciones en 7 días" className="grid grid-cols-2 xxs:grid-cols-1 max-sm:grid-cols-1" cifras={[
            { icono: 'messages-square', etiqueta: 'Pacientes que escribieron', valor: s.escribieron, cambio: contra(s.escribieron, s.escribieron_antes) },
            { icono: 'clock', etiqueta: 'Tiempo en contestar', valor: s.respuesta === null ? 'Sin datos' : duracion(s.respuesta), cambio: s.respuesta !== null && s.respuesta_antes !== null ? contra(s.respuesta, s.respuesta_antes, true) : undefined, nota: s.respuesta === null ? 'Nadie de la clínica contestó' : 'La mitad se contestó en menos' },
            { icono: 'calendar-check', etiqueta: 'Citas que salieron del chat', valor: citas, cambio: contra(citas, s.citas_antes), nota: `${s.citas_clinica} las puso la clínica y ${s.citas_recepcionista} la recepcionista` },
            { icono: 'headset', etiqueta: 'Las resolvió la recepcionista', valor: s.solas, nota: s.escribieron ? `${Math.round((s.solas / s.escribieron) * 100)} % de las que escribieron` : undefined }]} />
          {!!s.etiquetas.length && <section className="flex flex-col gap-2"><h3 className="m-0 text-sm font-semibold">De qué escribieron</h3><Pares items={s.etiquetas.map((e) => ({ clave: e.nombre, valor: e.n }))} /></section>}
        </div>}
    </Modal>
  );
}
