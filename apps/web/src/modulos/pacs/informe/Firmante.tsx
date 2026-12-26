import { useEffect, useState } from 'react';
import type { FirmaMedicoEval, MedicoPacs } from '@ecovita/shared';
import { Seleccion } from '@/components/ecognia/Campos';
import { Aviso } from '@/components/ecognia/Bloques';
import { SECCION, SECCION_T } from '../comun/clases';
import { Numero } from './Numero';
import * as api from '../api';
import { nombreMed } from '../comun/piezas';
import { Tarjeta } from '@/kit';

/**
 * Médico firmante (sección 5 del informe): el radiólogo que firma y la vista previa de la firma que saldrá en el PDF
 * (la firma llega incrustada, nunca su ruta). Sin firma registrada, avisa que el PDF saldrá con la línea en blanco.
 */
export const nombreMedico = (m: MedicoPacs) => nombreMed(`${m.nombre} ${m.apellido}`, m.sexo);

export function Firmante({ medicos, valor, onCambiar, bloqueado }: { medicos: MedicoPacs[]; valor: number | null; onCambiar: (v: number | null) => void; bloqueado: boolean }) {
  const [f, setF] = useState<FirmaMedicoEval | null>(null);
  useEffect(() => { setF(null); if (valor) void api.firmaMedico(valor).then(setF).catch(() => setF({ firma: null, sello: null, sello_forma: '' })); }, [valor]);
  const ops = medicos.map((m) => ({ valor: String(m.id), etiqueta: `${nombreMedico(m)}${m.especialidad ? ` · ${m.especialidad}` : ''}${m.subespecialidad ? ` · ${m.subespecialidad}` : ''}` }));
  return (
    <Tarjeta libre clase={SECCION}>
      <h2 className={SECCION_T}><Numero n={5} /> Médico firmante <span className="text-destructive-texto" aria-hidden="true">*</span></h2>
      <div className="grid max-w-xl gap-4">
        <Seleccion aria-label="Médico firmante" opciones={ops} valor={valor ? String(valor) : ''} onCambiar={(v) => onCambiar(Number(v) || null)}
          deshabilitada={bloqueado} placeholder="Selecciona el radiólogo que firma" />
        {valor && f?.firma && <div className="grid justify-items-start gap-2 rounded-md border border-dashed border-border p-4">
          <span className="text-xs text-muted-foreground">Firma que saldrá en el PDF</span>
          <img src={f.firma} alt="Firma del radiólogo" className="max-h-20 max-w-64 rounded-sm bg-white object-contain px-2 py-1" /></div>}
        {valor && f && !f.firma && <Aviso tono="aviso">Este médico no tiene firma digital registrada (Médicos → Firma y sello). El PDF saldrá con la línea en blanco.</Aviso>}
      </div>
    </Tarjeta>
  );
}
