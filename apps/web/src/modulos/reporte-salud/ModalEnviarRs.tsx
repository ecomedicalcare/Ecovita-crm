import { useEffect, useState } from 'react';
import { FILTROS_RS0, rellenarVars } from '@ecovita/shared';
import { Apilado, Boton, Campo, CampoArea, Cargando, Interruptor, Modal, Seleccion, Vacio, toast } from '@/kit';
import { contextoEnvio, enviar, type ContextoEnvioRs } from './api';
import { bytesPdfRs } from './pdf/descargar';
// Reporte de salud está fuera del CSS inicial (@source not): esta pieza también se abre desde la ficha de la empresa
import '@/estilos/modulos-propios.css';

/**
 * «Enviar a la empresa» (M10; empresa-correo.js del CRM con «Adjuntar el Reporte de salud»): el PDF del reporte emitido
 * «Para la empresa», con la plantilla de correo de empresa (asunto y mensaje editables, con sus variables), a los
 * correos de la empresa y de Recursos Humanos. Queda en «Correos enviados» de la empresa.
 */
const b64 = (u: Uint8Array) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };

export function ModalEnviarRs({ emitido, onCerrar }: { emitido: { id: number; codigo: string } | null; onCerrar: () => void }) {
  const [c, setC] = useState<ContextoEnvioRs | null>(null);
  const [error, setError] = useState('');
  const [para, setPara] = useState('');
  const [pl, setPl] = useState(0);
  const [asunto, setAsunto] = useState('');
  const [cuerpo, setCuerpo] = useState('');
  const [copia, setCopia] = useState(false);
  const [guardarEmail, setGuardarEmail] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    if (!emitido) return;
    setC(null); setError('');
    contextoEnvio(emitido.id).then((x) => {
      setC(x); setPara(x.email || x.email_rrhh);
      const p = x.plantillas.find((y) => y.predeterminada && y.reporte) ?? x.plantillas[0]!;
      setPl(p.id); setAsunto(p.asunto); setCuerpo(p.cuerpo);
    }).catch((e: Error) => setError(e.message));
  }, [emitido]);
  const elegir = (id: number) => { const p = c?.plantillas.find((x) => x.id === id); if (p) (setPl(id), setAsunto(p.asunto), setCuerpo(p.cuerpo)); };
  const mandar = async () => {
    if (!emitido || !c) return;
    setOcupado(true);
    try {
      const { bytes, nombre } = await bytesPdfRs(FILTROS_RS0, emitido.id);
      toast('ok', (await enviar({ id: emitido.id, para, plantilla_id: pl, asunto, cuerpo, copia_admin: copia, guardar_email: guardarEmail, adjunto: { b64: b64(bytes), nombre } })).mensaje);
      onCerrar();
    } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={!!emitido} onCerrar={() => !ocupado && onCerrar()} titulo={`Enviar ${emitido?.codigo ?? ''} a la empresa`} icono="send" tamano="lg"
      subtitulo="El PDF firmado del reporte «Para la empresa» va adjunto."
      pie={<><Boton onClick={onCerrar} disabled={ocupado}>Cancelar</Boton><Boton variante="primary" icono="send" ocupado={ocupado} disabled={!c || !para.trim()} onClick={() => void mandar()}>Enviar</Boton></>}>
      {error ? <Vacio icono="triangle-alert" error titulo="No se puede enviar" detalle={error} /> : !c ? <Cargando n={2} /> : (
        <Apilado>
          <div className="flex min-w-0 flex-col gap-2">
            <Campo etiqueta={`Para (${c.empresa})`} value={para} onChange={(e) => setPara(e.target.value)} placeholder="correo@empresa.com (varios separados por coma)" inputMode="email" autoComplete="email" />
            {c.email_rrhh && !para.includes(c.email_rrhh) && <Boton variante="ghost" tamano="sm" icono="plus" className="h-auto min-h-8 max-w-full self-start break-all whitespace-normal"
              onClick={() => setPara([para, c.email_rrhh].filter(Boolean).join(', '))}>Agregar Recursos Humanos ({c.email_rrhh})</Boton>}
          </div>
          <Seleccion etiqueta="Plantilla" valor={String(pl)} onCambiar={(v) => elegir(Number(v))} opciones={c.plantillas.map((x) => ({ valor: String(x.id), etiqueta: `${x.nombre}${x.reporte ? ' · con reporte' : ''}` }))} />
          <Campo etiqueta="Asunto" maxLength={200} value={asunto} onChange={(e) => setAsunto(e.target.value)} />
          <CampoArea etiqueta="Mensaje" rows={7} maxLength={8000} contador="cerca" value={cuerpo} onChange={(e) => setCuerpo(e.target.value)} />
          <div className="flex min-w-0 flex-col gap-2 rounded-lg border border-dashed border-border bg-muted p-4 text-sm">
            <b className="wrap-break-word">{rellenarVars(asunto, c.vars)}</b><p className="m-0 whitespace-pre-line wrap-break-word">{rellenarVars(cuerpo, c.vars)}</p>
            <small className="text-xs text-muted-foreground">Así lo recibe la empresa (las {'{variables}'} ya reemplazadas).</small></div>
          <Interruptor etiqueta={`Copia a la clínica${c.admin_email ? ` (${c.admin_email})` : ''}`} checked={copia} disabled={!c.admin_email} onChange={(e) => setCopia(e.target.checked)} />
          {!c.email && <Interruptor etiqueta="Guardar este correo en la empresa" checked={guardarEmail} onChange={(e) => setGuardarEmail(e.target.checked)} />}
        </Apilado>)}
    </Modal>
  );
}
