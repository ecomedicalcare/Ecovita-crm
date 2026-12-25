import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MEDIOS_CRITICO, MINUTOS_CRITICO, type EstudioPacs } from '@ecovita/shared';
import { Boton, fechaHora } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { nombrePac } from '../../comun/piezas';
import { ModalAviso } from './ModalAviso';

/**
 * pacs-m2 · F1: el hallazgo crítico en la ficha del estudio. Pendiente: aviso rojo con el hallazgo, cuánto lleva y
 * «Avisar hallazgo crítico» (se abre solo al volver de firmar, ?avisar=1). Avisado: quién lo recibió, cómo, cuándo y
 * quién lo registró, en verde. Sin crítico no se muestra nada.
 */
const hace = (min: number) => (min < 60 ? `hace ${min} min` : `hace ${Math.floor(min / 60)} h ${min % 60} min`);

export function CriticoEstudio({ e, puede, cambio }: { e: EstudioPacs; puede: boolean; cambio: () => void }) {
  const [sp, setSp] = useSearchParams(), c = e.critico;
  // ?avisar=1 lo abre en cuanto llega el crítico: si la ficha se pintó primero con la copia guardada (sin crítico),
  // un useState inicial se quedaba en falso y el aviso no salía (e2e 43 fallaba a ratos).
  const [manual, setAbierto] = useState(false);
  const abierto = manual || (sp.get('avisar') === '1' && !!c && !c.avisado && puede);
  const cerrar = () => { setAbierto(false); if (sp.has('avisar')) { const n = new URLSearchParams(sp); n.delete('avisar'); setSp(n, { replace: true }); } };
  if (!c) return null;
  if (c.avisado) return (
    <Aviso tono="ok" icono="circle-check" titulo="Hallazgo crítico avisado">
      {c.hallazgo}. Avisado a <b>{c.avisado.a}</b> por {MEDIOS_CRITICO[c.avisado.medio].toLowerCase()} el {fechaHora(c.avisado.en)}
      {c.avisado.por ? ` (lo registró ${c.avisado.por})` : ''}.{c.avisado.nota ? ` Nota: ${c.avisado.nota}` : ''}
    </Aviso>
  );
  const vencido = c.minutos >= MINUTOS_CRITICO;
  return (
    <>
      <Aviso tono="peligro" icono="triangle-alert" titulo={`Hallazgo crítico sin avisar · firmado ${hace(c.minutos)}`}
        accion={puede ? <Boton variante="danger" icono="phone" onClick={() => setAbierto(true)}>Avisar hallazgo crítico</Boton> : undefined}>
        {c.hallazgo}. {vencido ? `Pasó de ${MINUTOS_CRITICO} minutos${c.escalado ? ': ya se avisó al administrador' : ''}. ` : ''}
        Avise al médico que pidió el estudio y registre a quién se avisó.
      </Aviso>
      {abierto && <ModalAviso estudioId={e.id} paciente={nombrePac(e.paciente)} onCerrar={cerrar} alAvisar={cambio} />}
    </>
  );
}
