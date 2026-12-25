import { useEffect, useState } from 'react';
import { esDeConsulta, textoPendiente, type CertDetalle, type OpcionesCert } from '@ecovita/shared';
import { Boton, Icono, Modal, toast } from '@/kit';
import { infoIdioma, listaIdiomas } from './pdf/otros';
import { ElegirIdioma } from './modal/ElegirIdioma';
import { claveDetalle, detalle, enviar } from './api';
import { desarmar, letraSexo, cuerpoParaTipo } from './modal/texto';
import { formDe, textoDe } from './deConsulta/texto';

/**
 * Traducir un certificado ya emitido (_swalTraducirCert): solo idioma + cuerpo. «Cargar plantilla en …» con los datos del
 * paciente del certificado y «Traducir mi texto con Google» (propuesta: nunca guarda sola). El cuerpo no puede quedar vacío.
 */
export function ModalTraducir({ id, op, onCerrar }: { id: number | null; op: OpcionesCert; onCerrar: () => void }) {
  const [d, setD] = useState<CertDetalle | null>(null);
  const [txt, setTxt] = useState('');
  const [trad, setTrad] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [destino, setDestino] = useState('en');
  useEffect(() => {
    if (!id) { setD(null); return; }
    detalle(claveDetalle(id)).then((x) => {
      if (x.estado !== 'activo') throw new Error('Solo se pueden traducir certificados activos.');
      setD(x); setTxt(x.texto_personalizado ?? ''); setDestino(x.idioma === 'es' ? 'en' : 'es');
    }).catch((e: Error) => { toast('error', e.message || 'No se pudo obtener el certificado.'); onCerrar(); });
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const actual = d?.idioma ?? 'es';
  const nA = infoIdioma(actual).nombre_es, nD = infoIdioma(destino).nombre_es;
  const plantilla = () => { if (!d) return; const { tablaPac } = desarmar(d.texto_personalizado ?? '');
    setTxt(`${tablaPac ? '' : '[NO_PAC_TABLE]\n'}${esDeConsulta(d.tipo) ? textoDe(d.tipo, formDe(d), op.plantillas, d.paciente, destino) : cuerpoParaTipo(d.tipo, letraSexo(d.paciente), destino, d.tipo === 'laboral' && !!(d.diagnostico || d.fecha_inicio), op.plantillas, d.paciente)}`); };
  const google = async () => {
    if (!txt.trim()) return;
    setTrad(true);
    try { const r = await enviar<{ traducido: string }>('traducir', { texto: txt, idioma_origen: actual, idioma_destino: destino }); setTxt(r.traducido); }
    catch (e) { toast('error', `No se pudo traducir: ${(e as Error).message}`); } finally { setTrad(false); }
  };
  const guardar = async () => {
    if (!d) return;
    if (!txt.trim()) return toast('warn', 'El cuerpo no puede quedar vacío');
    // con-4: una licencia firmada no queda con «[REPOSO_DIAS]» sin llenar
    if (d.tipo && esDeConsulta(d.tipo) && textoPendiente(txt)) return toast('warn', 'Queda un dato entre corchetes sin completar.');
    // «No apto»: en español y en inglés lo revisa la API; en los demás idiomas, la plantilla de viaje también dice que está apto
    if (d.tipo === 'viaje' && !d.apto && !['es', 'en'].includes(destino) && txt.includes(cuerpoParaTipo('viaje', letraSexo(d.paciente), destino, false, op.plantillas, d.paciente).split(/[.,。、]/)[0]!.trim())) return toast('warn', 'El certificado está marcado «No apto», pero este texto dice que puede viajar.');
    setGuardando(true);
    try { await enviar('idioma', { cert_id: d.id, idioma_certificado: destino, texto_personalizado: txt.trim() }); toast('ok', 'Certificado traducido'); onCerrar(); }
    catch (e) { toast('error', (e as Error).message || 'Error al guardar'); } finally { setGuardando(false); }
  };
  return (
    <Modal abierto={!!id} onCerrar={onCerrar} titulo={`Traducir certificado ${d?.numero ?? ''}`} icono="globe" tamano="lg"
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={guardando} disabled={!d} onClick={() => void guardar()}>Guardar en {nD}</Boton></>}>
      {!d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : <div className="cx-trad">
        <div className="cx-trad__aviso">Este certificado está actualmente en <strong>{nA}</strong>. Elige a cuál pasarlo; al guardar quedará en <strong>{nD}</strong>.<br />
          El encabezado y el pie del documento se regeneran solos en el idioma nuevo — aquí solo se edita el <strong>cuerpo</strong>.</div>
        <ElegirIdioma valor={destino} idiomas={listaIdiomas().filter((x) => x.codigo !== actual)} onCambiar={setDestino} etiqueta="Traducir a" />
        <div className="cx-trad__btns">
          <Boton variante="soft" tamano="sm" icono="clipboard-list" onClick={plantilla}>Cargar plantilla en {nD}</Boton>
          <Boton variante="soft" tamano="sm" icono={trad ? 'hourglass' : 'globe'} disabled={trad} onClick={() => void google()}>{trad ? 'Traduciendo...' : 'Traducir mi texto con Google'}</Boton>
        </div>
        <textarea className="cx-trad__ta" rows={9} value={txt} onChange={(e) => setTxt(e.target.value)} aria-label="Cuerpo del certificado" />
        <small className="cx-trad__nota"><Icono n="info" /> Revisa y ajusta el texto antes de guardar — nada se traduce ni se guarda automáticamente sin que lo veas primero.</small>
      </div>}
    </Modal>
  );
}
