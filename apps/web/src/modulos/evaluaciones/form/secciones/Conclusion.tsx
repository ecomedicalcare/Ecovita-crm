import { useState } from 'react';
import type { FormEval } from '@ecovita/shared';
import { Boton, Modal, PadFirma, Rotulo, confirmar, toast } from '@/kit';
import { GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { Insignia } from '@/components/ecognia/Insignias';
import { Bloque } from '../../historia/Bloque';
import { AYUDA, LEER, REJA2 } from '../clases';
import { ResumenHallazgos } from '../Hallazgos';
import { Aptitud } from './Aptitud';
import { Seccion, Texto } from '../Seccion';
import type { Fe } from '../useFormEval';

/**
 * Observaciones e impresión clínica, aptitud laboral (si el motivo es laboral o así está configurado) y la
 * declaración del paciente, que incluye la autorización para remitir resultados: una sola firma cubre las dos.
 */
function ModalFirma({ abierto, cerrar, guardar }: { abierto: boolean; cerrar: () => void; guardar: (url: string) => void }) {
  const [img, setImg] = useState('');
  const salir = () => { setImg(''); cerrar(); };
  return (
    <Modal abierto={abierto} onCerrar={salir} titulo="Firma digital del paciente" icono="signature" subtitulo="Con el dedo, el lápiz o el mouse, dentro del recuadro."
      pie={<><Boton variante="ghost" onClick={salir}>Cancelar</Boton><Boton variante="primary" icono="check" disabled={!img} onClick={() => { guardar(img); salir(); }}>Guardar firma</Boton></>}>
      <PadFirma titulo="Paciente" activo={abierto} alto={200} onCambio={setImg} />
    </Modal>
  );
}

const AUTORIZA = [['aut_estudios', 'Autorizo el envío de los resultados de los estudios complementarios solicitados para esta evaluación.'],
  ['aut_aptitud', 'Autorizo el envío del informe de evaluación de aptitud laboral, cuando corresponda.'],
  ['aut_no_autoriza', 'No autorizo el envío de resultados a la empresa; solicito recibirlos personalmente.']] as const;

export function Conclusion({ f, d }: { f: Fe; d: FormEval }) {
  const [pad, setPad] = useState(false);
  const verApt = f.laboral || d.cfg.aptSiempre;
  const firma = f.txt('firma_paciente_img'), firmaSrc = firma.startsWith('data:') ? firma : '';
  const borrarFirma = async () => {
    const r = await confirmar({ title: '¿Borrar la firma del paciente?', text: 'Tendrá que firmar de nuevo.', icon: 'warning', confirmButtonText: 'Sí, borrar', confirmButtonColor: 'danger' });
    if (r.isConfirmed) f.poner({ firma_paciente_img: '' });
  };
  const aut = (c: string, on: boolean) => f.poner(c === 'aut_no_autoriza' ? { aut_no_autoriza: on, ...(on && { aut_estudios: false, aut_aptitud: false }) } : { [c]: on, ...(on && { aut_no_autoriza: false }) });
  return (
    <Seccion id="obs" f={f}>
      <ResumenHallazgos f={f} />
      <Texto f={f} c="observaciones_medicas" label="Observaciones médicas" ph="Conclusiones, diagnóstico, recomendaciones..." max={2000} area rows={4} />
      <Texto f={f} c="impresion_clinica" label="Impresión clínica" ph="Ej: Paciente clínicamente sano al momento de la evaluación." max={500} area />
      {verApt && <Aptitud f={f} />}
      {f.laboral && <Bloque titulo="Autorización para entregar los resultados" icono="send">
        <div className="grid min-w-0 grid-cols-1 gap-4">
          <p className="m-0 text-sm">{d.cfg.textos.autorizacion}</p>
          <div className={REJA2}>
            <Texto f={f} c="aut_destinatario" label="Destinatario autorizado" ph="Empresa o persona que recibe los resultados" max={200} />
            <Texto f={f} c="aut_correo" label="Correo electrónico autorizado" max={150} tipo="email" />
          </div>
          <div className="grid gap-2"><Rotulo>Alcance de la autorización</Rotulo>
            <GrupoOpciones etiqueta="Alcance de la autorización" multiple columnas={2} className="grid-cols-1">
              {AUTORIZA.map(([c, l]) => <Opcion key={c} multiple className={LEER} seleccionado={f.si(c)} disabled={f.ro} onClick={() => aut(c, !f.si(c))}>{l}</Opcion>)}
            </GrupoOpciones></div>
        </div>
      </Bloque>}
      <Bloque titulo="Declaración del paciente" icono="signature">
        <div className="grid min-w-0 grid-cols-1 gap-4">
          <p className="m-0 text-sm">{d.cfg.textos.declaracion}{f.laboral && ' Una sola firma cubre también la autorización para entregar los resultados.'}</p>
          <div className={REJA2}>
            <Texto f={f} c="firma_paciente" label="Nombre del paciente" ph="Nombre completo del paciente" />
            <div className="grid min-w-0 content-start justify-items-start gap-2"><Rotulo>Firma {firma && <Insignia tono="ok" icono="check">Firmado</Insignia>}</Rotulo>
              {firma ? <>
                {firmaSrc ? <img className="h-28 max-w-full rounded-md border border-border bg-white object-contain p-2" src={firmaSrc} alt="Firma del paciente" /> : <p className={AYUDA}>La firma está guardada, pero no se pudo mostrar.</p>}
                {!f.ro && <Boton variante="danger-ghost" tamano="sm" icono="eraser" onClick={() => void borrarFirma()}>Borrar y firmar de nuevo</Boton>}
              </> : f.ro ? <p className={AYUDA}>Sin firma digital del paciente.</p>
                : <Boton variante="soft" icono="signature" onClick={() => setPad(true)}>Dibujar firma del paciente</Boton>}
            </div>
          </div>
        </div>
      </Bloque>
      <ModalFirma abierto={pad} cerrar={() => setPad(false)} guardar={(url) => { f.poner({ firma_paciente_img: url }); toast('ok', 'Firma registrada'); }} />
    </Seccion>
  );
}
