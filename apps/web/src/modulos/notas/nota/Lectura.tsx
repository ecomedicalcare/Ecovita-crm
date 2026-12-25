import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SECCIONES_SOAP, type ContextoNota } from '@ecovita/shared';
import { Boton, Campo, CampoArea, Icono, Modal, Tarjeta, fecha, toast } from '@/kit';
import { SeccionPanel } from '@/components/ecognia/Bloques';
import { invalidar } from '@/lib/consulta';
import { conPdf, pdf } from '../api';
import { menuFila } from '../acciones';
import { APOYO, COLUMNA, CON_INDICE, TITULO } from '../clases';
import { Adendas, Anulada, CifrasVitales, InsigniaEvol, TextoSoap, fechaHoraNota } from '../Piezas';
import { signosLeidos } from '../util';
import * as api from './api';
import { Cabecera } from './Cabecera';
import { TarjetaMedico } from './Medico';

/**
 * Lectura de una nota firmada o anulada: SOAP con los signos interpretados, próximo control, adendas (F2) con «Agregar
 * adenda», la firma con fecha y hora (F4) y el médico con su firma y su sello. No se reedita.
 */
export function Lectura({ c, clave }: { c: ContextoNota; clave: string }) {
  const n = c.nota!, o = c.origen, nav = useNavigate();
  const [adenda, setAdenda] = useState(false);
  const recargar = () => invalidar(clave), signos = signosLeidos(n.vitales), firmada = n.estado === 'finalizado';
  return (
    <>
      <Cabecera o={o} nota={n} titulo="Nota de evolución" acciones={<>
        {conPdf(n) && <Boton variante="primary" icono="file-text" onClick={() => pdf(n.id)}>Ver PDF</Boton>}
        {c.perm.crear && firmada && <Boton variante="soft" icono="file-plus-2" onClick={() => setAdenda(true)}>Agregar adenda</Boton>}
        {(conPdf(n) || c.perm.eliminar) && <Boton variante="ghost" icono="ellipsis-vertical" aria-haspopup="menu" onClick={(e) => menuFila(e.currentTarget, { ...n, paciente: o.paciente }, c.perm.eliminar, recargar, undefined,
          () => nav(api.rutas.episodio(o.origen, o.id), { replace: true }))}>Más</Boton>}
      </>} />
      {n.estado === 'anulado' && <Anulada motivo={n.motivo_anulacion} />}
      <div className={CON_INDICE}>
        <div className={COLUMNA}>
          <Tarjeta como="article" clase="@container">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
              <span>{fecha(n.fecha)}{n.hora ? ` · ${n.hora}` : ''}</span><InsigniaEvol e={n.evolucion} />
              {n.proximo_control && <span>Próximo control: <b className="font-semibold text-foreground">{fecha(n.proximo_control)}</b></span>}
            </div>
            {SECCIONES_SOAP.map(([s, t]) => [
              s === 'objetivo' && signos.length > 0 && <SeccionPanel key="vit" titulo="Signos vitales"><CifrasVitales signos={signos} edad={o.paciente.edad} /></SeccionPanel>,
              <SeccionPanel key={s} titulo={t}><TextoSoap html={n[s]} /></SeccionPanel>])}
          </Tarjeta>
          {(firmada || n.adendas.length > 0) && <Tarjeta clase="gap-4"><h2 className={TITULO}><Icono n="file-plus-2" /> Adendas</h2>
            {n.adendas.length ? <Adendas lista={n.adendas} /> : <p className={APOYO}>Una nota firmada no se edita: lo que haya que corregir o completar se agrega como adenda.</p>}</Tarjeta>}
        </div>
        <Tarjeta como="aside" clase="gap-4 xl:sticky xl:top-20 xl:w-80 xl:flex-none" aria-label="Médico que firma">
          <h2 className={TITULO}><Icono n="signature" /> Médico que firma</h2>
          {n.medico_firma_id ? <TarjetaMedico id={n.medico_firma_id} /> : <p className="m-0 text-sm text-muted-foreground">Sin médico{n.redacto ? `. Redactó: ${n.redacto}` : ''}</p>}
          {n.firmado_en && <p className={APOYO}><Icono n="clock" /> Firmada el {fechaHoraNota(n.firmado_en)}</p>}
        </Tarjeta>
      </div>
      <ModalAdenda abierto={adenda} id={n.id} codigo={n.codigo} de={[o.paciente.nombre, o.paciente.edad].filter(Boolean).join(', ')} cerrar={() => setAdenda(false)} listo={recargar} />
    </>
  );
}

function ModalAdenda({ abierto, id, codigo, de, cerrar, listo }: { abierto: boolean; id: number; codigo: string; de: string; cerrar: () => void; listo: () => void }) {
  const [texto, setTexto] = useState(''), [motivo, setMotivo] = useState(''), [ocupado, setOcupado] = useState(false);
  const guardar = async () => {
    setOcupado(true);
    try { toast('ok', (await api.adenda(id, texto.trim(), motivo.trim())).msg); setTexto(''); setMotivo(''); cerrar(); listo(); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={abierto} onCerrar={cerrar} titulo={`Adenda a la nota ${codigo}`} icono="file-plus-2" subtitulo={`Paciente: ${de}. Queda debajo de la nota con la fecha, la hora, tu nombre y el motivo, y no se puede borrar.`}
      pie={<><Boton onClick={cerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} disabled={!texto.trim() || !motivo.trim()} onClick={() => void guardar()}>Agregar adenda</Boton></>}>
      <div className="flex min-w-0 flex-col gap-4">
        <Campo etiqueta="Motivo" obligatorio maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej. error de transcripción, resultado que llegó después…" />
        <CampoArea etiqueta="Texto de la adenda" obligatorio contador="cerca" rows={6} maxLength={4000} value={texto} onChange={(e) => setTexto(e.target.value)} />
      </div>
    </Modal>
  );
}
