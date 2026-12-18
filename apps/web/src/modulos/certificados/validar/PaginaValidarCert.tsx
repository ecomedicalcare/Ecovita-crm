import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import qrcode from 'qrcode-generator';
import type { PdfCert } from '@ecovita/shared';
import { Icono, toast } from '@/kit';
import { Button } from '@/components/ui/button';
import { Aviso } from '@/components/ecognia/Bloques';
import { CargandoValidacion, ErrorValidacion, PaginaValidacion } from '@/components/ecognia/Validacion';
import { api, ErrorApi } from '@/lib/api';
import { escribirDoc } from '@/lib/ventanaDoc';
import { urlValidarCert } from '../pdf/hoja';
import { docCert } from '../diseno/documento';
import { dmy } from '../util';
import { FormCodigo, QrYHash } from './Herramientas';
import { Tarjeta } from './Tarjeta';
import type { CentroVal, ValCert } from './tipos';

/**
 * Validación pública del certificado por QR (?token=) o código corto (?codigo=), sin sesión: estado, datos parciales,
 * ver / descargar / compartir mientras esté vigente, QR, código corto y la comprobación del hash SHA-256 del PDF hecha
 * en el navegador (el archivo no se sube). Piezas comunes en components/ecognia/Validacion (ronda id-6).
 */
const B = '/api/publico/certificado';
const dos = (n: number) => String(n).padStart(2, '0');

export default function PaginaValidarCert() {
  const [sp, setSp] = useSearchParams();
  const token = sp.get('token') ?? '', codigo = sp.get('codigo') ?? '';
  const [c, setC] = useState<ValCert | null>(null);
  const [centro, setCentro] = useState<CentroVal | null>(null);
  const [err, setErr] = useState<{ msg: string; bloqueado: boolean } | null>(null);
  useEffect(() => { void api<CentroVal>(`${B}?centro=1`).then(setCentro).catch(() => undefined); }, []);
  useEffect(() => {
    setC(null); setErr(null);
    api<ValCert>(`${B}?${token ? `token=${encodeURIComponent(token)}` : `codigo=${encodeURIComponent(codigo)}`}`, { cache: 'no-store' }).then(setC)
      .catch((e) => setErr({ msg: e instanceof ErrorApi ? e.message : 'No se pudo verificar el certificado.', bloqueado: e instanceof ErrorApi && e.status === 429 }));
  }, [token, codigo]);
  const pdf = () => api<PdfCert>(`${B}?token=${encodeURIComponent(c!.token)}&pdf=1`, { cache: 'no-store' });
  const ver = async (imprimir: boolean) => {
    const w = window.open('', '_blank'); if (!w) return;
    try { const d = await pdf(); escribirDoc(w, await docCert([d]), { imprimir }); }
    catch { w.close(); }
  };
  useEffect(() => { if (c?.estado === 'activo' && sp.get('descargar') === '1') void pdf().then(async (d) => { escribirDoc(window, await docCert([d])); }).catch((e: Error) => toast('error', `No se pudo abrir el PDF: ${e.message}`)); }, [c]); // eslint-disable-line react-hooks/exhaustive-deps
  const url = c ? urlValidarCert(c.token) : '';
  const qr = useMemo(() => { if (!url) return ''; const q = qrcode(0, 'H'); q.addData(url); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }).replace(/fill="#000000"/g, 'fill="#1e293b"'); }, [url]);
  const ce = c?.centro ?? centro, ahora = new Date();
  return (
    <PaginaValidacion titulo={`Validación de certificado médico · ${ce?.nombre ?? 'Ecognia'}`} centro={ce} sub="Verificación de certificados médicos"
      pie={<>
        <p className="m-0">Verificado el {dos(ahora.getDate())}/{dos(ahora.getMonth() + 1)}/{ahora.getFullYear()} a las {dos(ahora.getHours() % 12 || 12)}:{dos(ahora.getMinutes())} {ahora.getHours() < 12 ? 'a. m.' : 'p. m.'}</p>
        {ce?.telefono && <p className="m-0">Para consultas sobre este certificado, llama al centro médico: {ce.telefono}</p>}
      </>}>
      {err ? <ErrorValidacion titulo="No se pudo verificar el certificado" mensaje={err.msg} bloqueado={err.bloqueado} ayuda="Si cree que es un error, comuníquese con el centro médico que emitió el certificado.">
        {!err.bloqueado && <FormCodigo inicial={codigo} enviar={(x) => setSp({ codigo: x })} />}
      </ErrorValidacion> : !c ? <CargandoValidacion /> : <>
        <Tarjeta c={c} />
        {c.estado === 'activo' ? <div className="grid gap-2">
          <div className="flex flex-wrap justify-center gap-2 *:max-sm:flex-1 *:max-sm:basis-full">
            <Button size="lg" onClick={() => void ver(false)}><Icono n="eye" /> Ver certificado</Button>
            <Button size="lg" variant="outline" onClick={() => void ver(true)}><Icono n="download" /> Descargar PDF</Button>
            <Button size="lg" variant="outline" className="text-foreground" asChild>
              <a href={`https://wa.me/?text=${encodeURIComponent(`Certificado médico ${c.numero}, verifícalo aquí: ${url}`)}`} target="_blank" rel="noopener noreferrer"><Icono n="message-circle" /> Compartir por WhatsApp</a>
            </Button>
          </div>
          {c.fecha_vencimiento && <p className="m-0 text-center text-xs text-muted-foreground">Disponible hasta el {dmy(c.fecha_vencimiento)}</p>}
        </div> : c.estado === 'vencido' && <Aviso tono="aviso" icono="lock">La descarga pública de este certificado está deshabilitada porque superó su vigencia.</Aviso>}
        {c.estado === 'activo' && <QrYHash qr={qr} url={url} codigo={c.codigo_corto} hash={c.hash} />}
      </>}
    </PaginaValidacion>
  );
}
