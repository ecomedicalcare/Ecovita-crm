import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { esDeConsulta, type IdiomaCert, type OpcionesCert, type TipoCert } from '@ecovita/shared';
import { Boton, Cargando, Modal, confirmar, toast } from '@/kit';
import { Aviso, SeccionPanel } from '@/components/ecognia/Bloques';
import { ErrorApi } from '@/lib/api';
import { claveDetalle, detalle, enviar, pdfDatos } from '../api';
import { aBase64 } from '../../docmed/pdf/bytes';
import { bytesCert } from '../pdf/archivo';
import type { PedidoCert } from '../eventos';
import { Editor, TipoIdioma } from './Editor';
import { cuerpoPeticion, desdeDetalle, erroresCert, type ErroresCert, esGenerico, nuevo, conPlantilla, type FormCert } from './estado';
import { cambiar, diferencias } from './reposo';
import { PorTipo, Signos, Vigencia } from './Extras';
import { Medico, Paciente, cargarPaciente } from './Personas';
import { Destino } from './Destino';
import { textoFinal } from './texto';
import { infoIdioma } from '../pdf/otros';
import { abrirEspera } from '@/lib/ventanaDoc';
import '@/estilos/modulos-propios.css';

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
  const [sucio, setSucio] = useState(false);
  const [intento, setIntento] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const consulta = pedido?.modo === 'nuevo' ? pedido.consulta : undefined;
  const modo = pedido?.modo, edicion = modo === 'editar', bd = op.plantillas;
  const poner = (c: Partial<FormCert>) => { setSucio(true); setF((x) => (x ? cambiar(x, c) : x)); };
  const todos = f ? erroresCert(f, edicion, bd) : {};
  // «No apto» con el texto de apto se avisa enseguida; lo demás, al intentar guardar
  const errores: ErroresCert = intento ? todos : { cuerpo: f?.tipo === 'viaje' ? todos.cuerpo : undefined };

  useEffect(() => {
    setSucio(false); setIntento(false);
    if (!pedido) { setF(null); return; }
    let vivo = true;
    (async () => {
      if (pedido.modo === 'nuevo') {
        let base = nuevo(op);
        if (consulta) base = { ...base, med: consulta.medico, pac: consulta.paciente };
        if (pedido.pid) { const p = await cargarPaciente(pedido.pid).catch((e: Error) => { toast('warn', `No se pudo cargar el paciente: ${e.message}`); return null; }); if (p) base = { ...base, pac: p }; }
        if (vivo) setF(conPlantilla(base, bd));
        return;
      }
      const d = await detalle(claveDetalle(pedido.id));
      if (esDeConsulta(d.tipo) && alDeConsulta) { onCerrar(); return alDeConsulta(d.id); }
      if (pedido.modo === 'editar' && !['activo', 'borrador'].includes(d.estado)) throw new Error('Un certificado anulado ya no se edita.');
      if (pedido.modo === 'renovar' && d.estado === 'anulado') throw new Error('No se puede renovar un certificado anulado.');
      const base = desdeDetalle(op, d, pedido.modo === 'renovar');
      if (vivo) { setNum(d.numero); setF(base.cuerpo ? base : conPlantilla(base, bd)); }
    })().catch((e: Error) => { toast('error', e.message || 'No se pudo obtener el certificado.'); onCerrar(); });
    return () => { vivo = false; };
  }, [pedido]); // eslint-disable-line react-hooks/exhaustive-deps

  /** _actualizarZonas: el cuerpo se cambia solo si sigue siendo la plantilla genérica (o si se fuerza). */
  const regenerar = (c: Partial<FormCert>, forzar: boolean) => {
    setSucio(true);
    setF((x) => {
      if (!x) return x;
      const n = { ...x, ...c };
      return forzar || esGenerico(x, bd) ? conPlantilla(n, bd) : n;
    });
  };
  /** Lo que el médico escribió en el cuerpo no se reemplaza por la plantilla sin preguntar (SIS-3). */
  const reemplazar = async (que: string, c: Partial<FormCert>) => {
    if (!f) return;
    if (!esGenerico(f, bd) && !(await confirmar({ icon: 'question', title: '¿Reemplazar el texto que escribiste?', text: `${que} pone la plantilla en el cuerpo del certificado y se pierde lo que escribiste.`,
      confirmButtonText: 'Reemplazar', cancelButtonText: 'Dejar como está' })).isConfirmed) return;
    regenerar(c, true);
  };
  const antesDeCerrar = async () => !sucio || (await confirmar({ title: '¿Cerrar sin guardar?', text: 'Se perderá lo que escribiste en este certificado.', confirmButtonText: 'Cerrar sin guardar', cancelButtonText: 'Seguir editando', confirmButtonColor: 'danger' })).isConfirmed;
  const cambiarTipo = (t: TipoCert) => void reemplazar('Cambiar el tipo', { tipo: t, empresa: t === 'laboral' ? f?.empresa ?? 0 : 0 });
  const cambiarIdioma = async (i: IdiomaCert) => {
    if (!f || f.idioma === i) return;
    if (!esGenerico(f, bd) && !(await confirmar({ icon: 'question', title: `¿Cambiar el certificado a ${infoIdioma(i).nombre_es}?`,
      html: 'El texto que ya escribiste en el cuerpo se reemplazará por la plantilla del idioma nuevo.<br><small>Si en vez de reemplazarlo quieres traducir tu propio texto, usa «Traducir» después de guardar el certificado.</small>',
      confirmButtonText: 'Cambiar idioma' })).isConfirmed) return;
    regenerar({ idioma: i }, true);
  };

  const guardar = async (imprimir = false) => {
    if (!f || !pedido) return;
    const malos = Object.values(todos).filter(Boolean);
    if (malos.length) {
      setIntento(true);
      setTimeout(() => caja.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 60);
      return toast('warn', malos.length > 1 ? `Revisa ${malos.length} datos marcados en rojo.` : malos[0]!);
    }
    const dif = diferencias(f);
    if (dif.length && !(await confirmar({ title: 'El texto no coincide con los campos', text: `${dif.join(' ')} Corrígelo antes de firmar, o guárdalo si así lo quieres.`, confirmButtonText: 'Guardar así', cancelButtonText: 'Corregir' })).isConfirmed) return;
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
        const j = await confirmar({ icon: 'warning', title: 'Paciente marcado como NO APTO', text: e.message, input: 'textarea',
          inputPlaceholder: 'Justificación para emitir de todas formas...', confirmButtonText: 'Emitir con justificación',
          inputValidator: (v: string) => (!v ? 'La justificación es obligatoria para continuar' : null) });
        if (!j.isConfirmed) { toast('info', 'Emisión cancelada.'); return; }
        r = await mandar(accion, { ...body, justificacion_no_apto: j.value });
      }
      // fin-13d (D6): el borrador no se envía; sale al pulsar «Emitir»
      const avisos = edicion || r.borrador ? [] : await envioAuto(r.cert_id, f);
      onCerrar();
      if (alEmitir) return alEmitir(r.cert_id, r.msg, avisos, espera);
      await confirmar({ icon: 'success', title: r.borrador ? 'Borrador guardado' : pedido.modo === 'renovar' ? 'Certificado renovado' : edicion ? 'Certificado actualizado' : 'Certificado emitido',
        text: r.borrador ? r.msg : undefined,
        html: avisos.length ? `<ul class="m-0 grid list-none gap-2 p-0">${avisos.map((a) => `<li>${escapar(a)}</li>`).join('')}</ul>` : undefined,
        showCancelButton: false, showConfirmButton: !!avisos.length, timer: avisos.length ? undefined : 2200, timerProgressBar: !avisos.length });
      nav(`/certificados/${r.cert_id}`);
    } catch (e) { toast('error', e instanceof Error ? e.message : 'Error al guardar'); }
    finally { setOcupado(false); }
  };

  const titulo = modo === 'renovar' ? 'Renovar certificado' : edicion ? 'Editar certificado' : 'Nuevo certificado';
  return (
    <Modal abierto={!!pedido} onCerrar={onCerrar} antesDeCerrar={antesDeCerrar} titulo={titulo} icono={modo === 'renovar' ? 'refresh-cw' : edicion ? 'pencil' : 'scroll-text'} tamano="xl"
      subtitulo={edicion && num ? num : undefined}
      pie={<div className="ml-auto flex flex-wrap gap-2 max-md:w-full"><Boton onClick={() => void antesDeCerrar().then((si) => si && onCerrar())}>Cancelar</Boton><Boton variante={alEmitir ? undefined : 'primary'} icono={edicion ? 'save' : 'scroll-text'} ocupado={ocupado} disabled={!f} onClick={() => void guardar()}>
        {modo === 'renovar' ? 'Emitir renovación' : edicion ? 'Guardar cambios' : 'Emitir certificado'}</Boton>
        {alEmitir && <Boton variante="primary" icono="printer" ocupado={ocupado} disabled={!f} onClick={() => void guardar(true)}>{edicion ? 'Guardar e imprimir' : 'Emitir e imprimir'}</Boton>}</div>}>
      {!f ? <Cargando /> : <div ref={caja} className="grid min-w-0 grid-cols-1 gap-6">
        {modo === 'renovar' && <Aviso tono="aviso" icono="refresh-cw">Renovando a partir de {num}. Verifica los datos, confirma los signos vitales y selecciona el médico.</Aviso>}
        <SeccionPanel titulo="Médico y paciente" icono="users">
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <Medico med={f.med} fijo={!!consulta} error={errores.med} poner={(m) => poner({ med: m })} />
            <Paciente pac={f.pac} editable={!edicion && !consulta} error={errores.pac} poner={(p) => regenerar({ pac: p }, false)} />
          </div>
        </SeccionPanel>
        <TipoIdioma f={f} edicion={edicion} cambiarTipo={cambiarTipo} cambiarIdioma={(i) => void cambiarIdioma(i)} />
        <Editor f={f} poner={poner} op={op} edicion={edicion} errores={errores} restaurar={() => void reemplazar('Restaurar', {})} />
        <PorTipo f={f} poner={poner} errores={errores} incap={(v) => void reemplazar(v ? 'Marcar el reposo' : 'Quitar el reposo', { incap: v, ...(consulta && { dx: v ? f.dx || consulta.dx : '' }) })} />
        <Destino f={f} poner={poner} numero={edicion ? num : undefined} />
        <Signos f={f} poner={poner} errores={errores} />
        <Vigencia f={f} poner={poner} errores={errores} />
      </div>}
    </Modal>
  );
}

const escapar = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Envío automático al emitir (correo con el PDF, WhatsApp) y lo que pasó con cada uno. */
async function envioAuto(id: number, f: FormCert): Promise<string[]> {
  const av: string[] = [];
  if (f.autoCorreo) {
    try { const pdf = aBase64(await bytesCert([await pdfDatos(id)])); const r = await enviar<{ msg: string }>('enviar', { cert_id: id, canal: 'correo', pdf }); av.push(r.msg); }
    catch (e) { av.push(`Correo: ${(e as Error).message}`); }
  }
  if (f.autoWa) {
    try { const r = await enviar<{ msg: string; abrir: string | null }>('enviar', { cert_id: id, canal: 'whatsapp' }); if (r.abrir) window.open(r.abrir, '_blank', 'noopener'); av.push(r.msg); }
    catch (e) { av.push(`WhatsApp: ${(e as Error).message}`); }
  }
  return av;
}
