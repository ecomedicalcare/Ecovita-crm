import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { esDeConsulta, type IdiomaCert, type OpcionesCert, type TipoCert } from '@ecovita/shared';
import { Boton, Icono, Modal, confirmar, toast } from '@/kit';
import { ErrorApi } from '@/lib/api';
import { claveDetalle, detalle, enviar, pdfDatos } from '../api';
import { aBase64 } from '../../docmed/pdf/bytes';
import { bytesCert } from '../pdf/archivo';
import type { PedidoCert } from '../eventos';
import { Editor, TipoIdioma } from './Editor';
import { cuerpoPeticion, desdeDetalle, esGenerico, nuevo, plantillaDe, type FormCert } from './estado';
import { PorTipo, Signos, Vigencia } from './Extras';
import { Medico, Paciente, cargarPaciente } from './Personas';
import { Destino } from './Destino';
import { textoFinal } from './texto';
import { infoIdioma } from '../pdf/otros';
import { abrirEspera } from '@/lib/ventanaDoc';
import './modal.css';

/**
 * Nuevo / Editar / Renovar certificado (_swalCert): mismas secciones y validaciones; si la evaluación dice NO APTO pide la
 * justificación y reintenta; tras emitir intenta el envío automático (correo con el PDF, WhatsApp) y abre el detalle.
 */
interface Props {
  pedido: PedidoCert | null; op: OpcionesCert; onCerrar: () => void;
  /** La licencia y la constancia se editan en su propia ventana (con-4). */
  alDeConsulta?: (id: number) => void;
  /** Quien lo abre sigue por su cuenta al guardar, sin ir al detalle. `ventana`: la que espera el PDF. */
  alEmitir?: (id: number, msg: string, avisos: string[], ventana?: Window | null) => void;
}

export function ModalCert({ pedido, op, onCerrar, alDeConsulta, alEmitir }: Props) {
  const nav = useNavigate();
  const [f, setF] = useState<FormCert | null>(null);
  const [num, setNum] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const consulta = pedido?.modo === 'nuevo' ? pedido.consulta : undefined;
  const modo = pedido?.modo, edicion = modo === 'editar', bd = op.plantillas;
  const poner = (c: Partial<FormCert>) => setF((x) => (x ? { ...x, ...c } : x));

  useEffect(() => {
    if (!pedido) { setF(null); return; }
    let vivo = true;
    (async () => {
      if (pedido.modo === 'nuevo') {
        let base = nuevo(op);
        if (consulta) base = { ...base, med: consulta.medico, pac: consulta.paciente };
        if (pedido.pid) { const p = await cargarPaciente(pedido.pid).catch((e: Error) => { toast('warn', `No se pudo cargar el paciente: ${e.message}`); return null; }); if (p) base = { ...base, pac: p }; }
        if (vivo) setF({ ...base, cuerpo: plantillaDe(base, bd) });
        return;
      }
      const d = await detalle(claveDetalle(pedido.id));
      if (esDeConsulta(d.tipo) && alDeConsulta) { onCerrar(); return alDeConsulta(d.id); }
      if (pedido.modo === 'editar' && !['activo', 'borrador'].includes(d.estado)) throw new Error('Un certificado anulado ya no se edita.');
      if (pedido.modo === 'renovar' && d.estado === 'anulado') throw new Error('No se puede renovar un certificado anulado.');
      const base = desdeDetalle(op, d, pedido.modo === 'renovar');
      if (vivo) { setNum(d.numero); setF(base.cuerpo ? base : { ...base, cuerpo: plantillaDe(base, bd) }); }
    })().catch((e: Error) => { toast('error', e.message || 'No se pudo obtener el certificado.'); onCerrar(); });
    return () => { vivo = false; };
  }, [pedido]); // eslint-disable-line react-hooks/exhaustive-deps

  /** _actualizarZonas: el cuerpo se cambia solo si sigue siendo la plantilla genérica (o si se fuerza). */
  const regenerar = (c: Partial<FormCert>, forzar: boolean) => setF((x) => {
    if (!x) return x;
    const n = { ...x, ...c };
    return forzar || esGenerico(x, bd) ? { ...n, cuerpo: plantillaDe(n, bd) } : n;
  });
  const cambiarTipo = (t: TipoCert) => regenerar({ tipo: t, empresa: t === 'laboral' ? f?.empresa ?? 0 : 0 }, true);
  const cambiarIdioma = async (i: IdiomaCert) => {
    if (!f || f.idioma === i) return;
    if (!esGenerico(f, bd) && !(await confirmar({ icon: 'question', title: `¿Cambiar el certificado a ${infoIdioma(i).nombre_es}?`,
      html: 'El texto que ya escribiste en el cuerpo se reemplazará por la plantilla del idioma nuevo.<br><small>Si en vez de reemplazarlo quieres traducir tu propio texto, usa «Traducir» después de guardar el certificado.</small>',
      confirmButtonText: 'Cambiar idioma' })).isConfirmed) return;
    regenerar({ idioma: i }, true);
  };

  const guardar = async (imprimir = false) => {
    if (!f || !pedido) return;
    if (!edicion && !f.pac) return toast('warn', 'Debes seleccionar un paciente');
    const body: Record<string, unknown> = { ...cuerpoPeticion(f, textoFinal(f.cuerpo, f.tablaPac)) };
    if (pedido.modo === 'editar') body.cert_id = pedido.id;
    else {
      body.paciente_id = f.pac!.id;
      if (consulta) body.consulta_id = consulta.id;
      if (pedido.modo === 'renovar') body.renovado_de_id = pedido.id;
      if (f.tipo === 'laboral' && f.empresa) body.empresa_id = f.empresa;
      if (f.cofirma && f.cofirmante) body.medico_cofirmante_id = f.cofirmante;
    }
    let espera: Window | null | undefined;
    const mandar = (accion: string, datos: Record<string, unknown>) => {
      if (imprimir) espera = abrirEspera('Preparando el certificado…');
      return enviar<{ msg: string; cert_id: number; borrador?: boolean }>(accion, datos).catch((e: unknown) => { espera?.close(); throw e; });
    };
    setOcupado(true);
    try {
      const accion = edicion ? 'editar' : 'crear';
      let r: { msg: string; cert_id: number; borrador?: boolean };
      try { r = await mandar(accion, body); }
      catch (e) {
        if (!(e instanceof ErrorApi && e.codigo === 'no_apto')) throw e;
        const j = await confirmar({ icon: 'warning', title: 'Paciente marcado como NO APTO', html: `<p style="font-size:.9rem;text-align:left">${e.message}</p>`, input: 'textarea',
          inputPlaceholder: 'Justificación para emitir de todas formas...', confirmButtonText: 'Emitir con justificación', confirmButtonColor: '#b45309',
          inputValidator: (v: string) => (!v ? 'La justificación es obligatoria para continuar' : null) });
        if (!j.isConfirmed) { toast('info', 'Emisión cancelada.'); return; }
        r = await mandar(accion, { ...body, justificacion_no_apto: j.value });
      }
      // fin-13d (D6): el borrador no se envía; sale al pulsar «Emitir»
      const avisos = edicion || r.borrador ? [] : await envioAuto(r.cert_id, f);
      onCerrar();
      if (alEmitir) return alEmitir(r.cert_id, r.msg, avisos, espera);
      await confirmar({ icon: 'success', title: r.borrador ? 'Borrador guardado' : pedido.modo === 'renovar' ? 'Certificado Renovado' : edicion ? 'Certificado Actualizado' : 'Certificado Emitido',
        text: r.borrador ? r.msg : undefined,
        html: avisos.length ? `<div style="text-align:left;font-size:.85rem;margin-top:.5rem">${avisos.map((a) => `<div>${a}</div>`).join('')}</div>` : undefined,
        showCancelButton: false, showConfirmButton: !!avisos.length, timer: avisos.length ? undefined : 2200, timerProgressBar: !avisos.length });
      nav(`/certificados/${r.cert_id}`);
    } catch (e) { toast('error', e instanceof Error ? e.message : 'Error al guardar'); }
    finally { setOcupado(false); }
  };

  const titulo = modo === 'renovar' ? 'Renovar Certificado' : edicion ? 'Editar Certificado' : 'Nuevo Certificado';
  return (
    <Modal abierto={!!pedido} onCerrar={onCerrar} titulo={titulo} icono={modo === 'renovar' ? 'refresh-cw' : edicion ? 'pencil' : 'scroll-text'} tamano="xl"
      subtitulo={edicion && num ? num : undefined}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante={alEmitir ? undefined : 'primary'} icono={edicion ? 'save' : 'scroll-text'} ocupado={ocupado} disabled={!f} onClick={() => void guardar()}>
        {modo === 'renovar' ? 'Emitir Renovación' : edicion ? 'Guardar Cambios' : 'Emitir Certificado'}</Boton>
        {alEmitir && <Boton variante="primary" icono="printer" ocupado={ocupado} disabled={!f} onClick={() => void guardar(true)}>{edicion ? 'Guardar e imprimir' : 'Emitir e imprimir'}</Boton>}</>}>
      {!f ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div> : <div className="swal-cert-form-v3">
        {modo === 'renovar' && <div className="sw3-renov"><Icono n="refresh-cw" /> Renovando a partir de {num}. Verifica los datos, confirma signos vitales y selecciona el médico.</div>}
        <div className="sw3-section">
          <div className="sw3-legend"><Icono n="users" /> Médico y paciente</div>
          <div className="sw3-grid2 sw3-personas">
            <Medico med={f.med} fijo={!!consulta} poner={(m) => poner({ med: m })} />
            <Paciente pac={f.pac} editable={!edicion && !consulta} poner={(p) => regenerar({ pac: p }, false)} />
          </div>
        </div>
        <TipoIdioma f={f} edicion={edicion} cambiarTipo={cambiarTipo} cambiarIdioma={(i) => void cambiarIdioma(i)} />
        <Editor f={f} poner={poner} op={op} edicion={edicion} restaurar={() => poner({ cuerpo: plantillaDe(f, bd) })} />
        <PorTipo f={f} poner={poner} incap={(v) => regenerar({ incap: v, ...(consulta && { dx: v ? f.dx || consulta.dx : '' }) }, true)} />
        <Destino f={f} poner={poner} numero={edicion ? num : undefined} />
        <Signos f={f} poner={poner} />
        <Vigencia f={f} poner={poner} />
      </div>}
    </Modal>
  );
}

/** Envío automático al emitir (enviar_auto_correo / enviar_auto_whatsapp) con sus avisos ✅ / ⚠️. */
async function envioAuto(id: number, f: FormCert): Promise<string[]> {
  const av: string[] = [];
  if (f.autoCorreo) {
    try { const pdf = aBase64(await bytesCert([await pdfDatos(id)])); const r = await enviar<{ msg: string }>('enviar', { cert_id: id, canal: 'correo', pdf }); av.push(`✅ ${r.msg}`); }
    catch (e) { av.push(`⚠️ Correo: ${(e as Error).message}`); }
  }
  if (f.autoWa) {
    try { const r = await enviar<{ msg: string; abrir: string | null }>('enviar', { cert_id: id, canal: 'whatsapp' }); if (r.abrir) window.open(r.abrir, '_blank', 'noopener'); av.push(`✅ ${r.msg}`); }
    catch (e) { av.push(`⚠️ WhatsApp: ${(e as Error).message}`); }
  }
  return av;
}
