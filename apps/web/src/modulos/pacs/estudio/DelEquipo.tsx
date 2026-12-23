import { useState } from 'react';
import type { EstudioPacs } from '@ecovita/shared';
import { Boton, confirmar, nf, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { nombrePac } from '../comun/piezas';
import * as api from '../api';

/**
 * pacs-d3 · lo que llegó solo del equipo, en el estudio:
 *  · «Confirmar paciente» (Carlos: «Solo si no hay Worklist»): las imágenes se unieron por el número escrito en el ID del
 *    paciente; no se firma hasta confirmarlo (P0). Muestra lo que escribió el equipo junto al paciente del estudio.
 *  · «Llegaron N imágenes del equipo X».
 */
export function DelEquipo({ e, puede, cambio }: { e: EstudioPacs; puede: boolean; cambio: () => void }) {
  const [ocupado, setOcupado] = useState(false);
  const delEquipo = e.archivos.filter((a) => a.equipo), equipos = [...new Set(delEquipo.map((a) => a.equipo))].join(', ');
  const cp = e.confirmar_paciente;
  const confirmarPac = async () => {
    const ok = await confirmar({ icon: 'question', title: `¿Las imágenes son de ${nombrePac(e.paciente)}?`, text: `El equipo las mandó como «${cp?.nombre_equipo?.replace(/\^/g, ' ') || 'sin nombre'}» con el ID «${cp?.id_equipo ?? ''}». Míralas antes de confirmar.`, confirmButtonText: 'Sí, es el paciente' });
    if (!ok.isConfirmed) return;
    setOcupado(true);
    try { toast('ok', (await api.confirmarPaciente(e.id)).msg); cambio(); } catch (x) { toast('error', (x as Error).message); } finally { setOcupado(false); }
  };
  if (cp) return (
    <Aviso tono="aviso" icono="user-check" titulo="Confirmar paciente"
      accion={puede ? <Boton variante="soft" icono="check" ocupado={ocupado} onClick={() => void confirmarPac()}>Confirmar paciente</Boton> : undefined}>
      Las imágenes llegaron sin el número del estudio y se unieron por el número escrito en el ID del paciente del equipo
      («{cp.id_equipo}», {cp.nombre_equipo?.replace(/\^/g, ' ') || 'sin nombre'}). El informe no se puede firmar hasta confirmar que es {nombrePac(e.paciente)}.
    </Aviso>
  );
  if (!delEquipo.length) return null;
  return <Aviso tono="info" icono="scan-line" titulo="Llegaron del equipo">{nf(delEquipo.length)} {delEquipo.length === 1 ? 'imagen llegó sola' : 'imágenes llegaron solas'} de {equipos}.</Aviso>;
}
