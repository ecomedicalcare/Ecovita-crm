import { useState } from 'react';
import type { EstudioPacs, OpcionesPacs } from '@ecovita/shared';
import { Boton, Modal, confirmar, fechaHora, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { CampoArea, Seleccion } from '@/components/ecognia/Campos';
import * as api from '../api';
import { SeccionPacs } from '../comun/Bloques';
import { CAJA_TEXTO, LISTA, SUB } from '../comun/clases';
import { nombreMed } from '../comun/piezas';
import { nombreMedico } from '../informe/Firmante';
import { abrirEnvio } from '../envio/host';

/**
 * pacs-m2 · F5 (Carlos, 22-dic-2026: «Adenda firmada aparte»): con el informe firmado, «Agregar adenda» suma una nota
 * que el médico firma aparte. El informe no cambia (ni su versión ni su QR); la adenda sale debajo en el PDF. Al firmarla
 * se ofrece reenviar el informe al paciente. Para un error del informe sigue «Re-editar informe firmado».
 */
export function Adendas({ e, op, cambio }: { e: EstudioPacs; op: OpcionesPacs; cambio: () => void }) {
  const [abierto, setAbierto] = useState(false), lista = e.adendas ?? [];
  const puede = op.perm.informar && e.informe?.estado === 'final' && e.estado !== 'cancelado';
  if (e.informe?.estado !== 'final' || (!lista.length && !puede)) return null;
  return (
    <SeccionPacs titulo="Adendas" icono="file-pen-line"
      extra={puede && <Boton variante="soft" tamano="sm" icono="plus" onClick={() => setAbierto(true)}>Agregar adenda</Boton>}>
      {lista.length ? <ol className={LISTA}>{lista.map((a, i) => <li key={a.id} className="grid gap-2">
        <span className={SUB}>Adenda {i + 1} · firmada el {fechaHora(a.firmado)} · {nombreMed(a.medico, a.medico_sexo)}</span>
        <p className={CAJA_TEXTO}>{a.texto}</p></li>)}</ol>
        : <p className="m-0 text-sm text-muted-foreground">Para agregar algo al informe firmado sin cambiarlo, use «Agregar adenda»: sale debajo del informe con su propia firma.</p>}
      {abierto && <ModalAdenda e={e} op={op} onCerrar={() => setAbierto(false)} alFirmar={cambio} />}
    </SeccionPacs>
  );
}

function ModalAdenda({ e, op, onCerrar, alFirmar }: { e: EstudioPacs; op: OpcionesPacs; onCerrar: () => void; alFirmar: () => void }) {
  const [texto, setTexto] = useState(''), [mid, setMid] = useState(e.interpreta ? String(e.interpreta.id) : ''), [ocupado, setOcupado] = useState(false), [falla, setFalla] = useState('');
  const firmar = async () => {
    if (texto.trim().length < 3) { setFalla('Escriba el texto de la adenda.'); return; }
    if (!mid) { setFalla('Elija el médico que firma la adenda.'); return; }
    setOcupado(true); setFalla('');
    try {
      const r = await api.firmarAdenda({ estudio_id: e.id, texto: texto.trim(), medico_id: Number(mid) });
      toast('ok', r.msg); alFirmar(); onCerrar();
      if (op.perm.informar && (await confirmar({ icon: 'question', title: '¿Reenviar el informe al paciente?', html: 'El PDF ya lleva la adenda debajo del informe.',
        confirmButtonText: 'Reenviar', cancelButtonText: 'Ahora no' })).isConfirmed) abrirEnvio(e.id);
    } catch (x) { setFalla(x instanceof Error ? x.message : String(x)); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto onCerrar={onCerrar} tamano="lg" icono="file-pen-line" titulo="Agregar adenda" subtitulo={`Informe del estudio ${e.numero}`}
      onSubmit={(x) => { x.preventDefault(); void firmar(); }}
      pie={<><Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton>
        <Boton variante="ok" icono="badge-check" disabled={ocupado} onClick={() => void firmar()}>{ocupado ? 'Firmando…' : 'Firmar adenda'}</Boton></>}>
      <div className="grid gap-6">
      <Aviso tono="info" icono="lock">El informe firmado no cambia. La adenda sale debajo, con su fecha y la firma del médico. Una adenda firmada no se puede editar.</Aviso>
      <CampoArea etiqueta="Texto de la adenda" obligatorio value={texto} maxLength={4000} rows={6} onChange={(x) => setTexto(x.target.value)}
        placeholder="Ej.: Se revisaron las imágenes con el estudio previo del 10/11: el nódulo descrito no ha cambiado de tamaño." />
      <Seleccion etiqueta="Médico que firma la adenda" valor={mid} onCambiar={setMid} placeholder="Elija el médico"
        opciones={op.medicos.map((m) => ({ valor: String(m.id), etiqueta: nombreMedico(m) }))} />
      {falla && <p role="alert" className="m-0 text-sm font-semibold text-destructive-texto">{falla}</p>}
      </div>
    </Modal>
  );
}
