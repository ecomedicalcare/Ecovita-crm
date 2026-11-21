import { useEffect, useState } from 'react';
import type { FirmaMedicoEval, MedicoPacs } from '@ecovita/shared';
import { Icono } from '@/kit';
import * as api from '../api';
import { nombreMed } from '../comun/piezas';

/**
 * Médico firmante (sección 5 del informe): el radiólogo que firma y la vista previa de la firma que saldrá en el PDF
 * (la firma llega incrustada, nunca su ruta). Sin firma registrada, avisa que el PDF saldrá con la línea en blanco.
 */
export const nombreMedico = (m: MedicoPacs) => nombreMed(`${m.nombre} ${m.apellido}`, m.sexo);

export function Firmante({ medicos, valor, onCambiar, bloqueado }: { medicos: MedicoPacs[]; valor: number | null; onCambiar: (v: number | null) => void; bloqueado: boolean }) {
  const [f, setF] = useState<FirmaMedicoEval | null>(null);
  useEffect(() => { setF(null); if (valor) void api.firmaMedico(valor).then(setF).catch(() => setF({ firma: null, sello: null, sello_forma: '' })); }, [valor]);
  return (
    <section className="ck-card px-sec">
      <h2 className="px-sec__t"><span className="px-num">5</span> Médico firmante <span className="px-req">*</span></h2>
      <div className="px-firmasel">
        <select className="ck-select" value={valor ?? ''} disabled={bloqueado} aria-label="Médico firmante" onChange={(e) => onCambiar(Number(e.target.value) || null)}>
          <option value="">— Selecciona el radiólogo que firma —</option>
          {medicos.map((m) => <option key={m.id} value={m.id}>{nombreMedico(m)}{m.especialidad ? ` · ${m.especialidad}` : ''}{m.subespecialidad ? ` · ${m.subespecialidad}` : ''}</option>)}
        </select>
        {valor && f?.firma && <div className="px-firmaprev"><span className="ck-lbl">Firma que saldrá en el PDF</span><img src={f.firma} alt="Firma del radiólogo" /></div>}
        {valor && f && !f.firma && <div className="px-firmaprev px-firmaprev--warn"><Icono n="triangle-alert" /> Este médico no tiene firma digital registrada (Médicos → Firma y sello). El PDF saldrá con la línea en blanco.</div>}
      </div>
    </section>
  );
}
