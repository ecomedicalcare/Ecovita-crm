import { useRef, useState } from 'react';
import type { CertDetalle } from '@ecovita/shared';
import { Boton, Icono, Tarjeta, confirmar, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { CAJA, CAJA_TIT } from '../clases';
import { apiBlob, descargarArchivo } from '@/lib/api';
import { enviar, subirApostilla, urlApostilla } from '../api';
import { HojaSellada } from '../SelloApostilla';
import { dmy, dmyHm } from '../util';

/**
 * Tarjeta «Apostilla» del detalle (pedido de Carlos, 19-nov-2026): el certificado va al MIREX y, al volver apostillado, se
 * sube aquí (PDF o foto, carpeta privada), se ve, se descarga y se envía por correo al paciente con su plantilla.
 */
export function TarjetaApostilla({ c, editar }: { c: CertDetalle; editar: boolean }) {
  const inp = useRef<HTMLInputElement>(null);
  const [ocupado, setOcupado] = useState<'' | 'subir' | 'enviar' | 'quitar'>('');
  const ap = c.apostilla, listo = !!ap.archivo, activo = c.estado !== 'anulado';
  if (!ap.pedir && !listo) return null;
  const nombre = ap.archivo?.nombre ?? '';

  const subir = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 15 * 1024 * 1024) return toast('warn', 'El archivo pasa de 15 MB.');
    setOcupado('subir');
    try { toast('ok', (await subirApostilla(c.id, f)).msg); }
    catch (e) { toast('error', (e as Error).message); }
    finally { setOcupado(''); if (inp.current) inp.current.value = ''; }
  };
  const ver = async () => {
    const w = window.open('', '_blank');
    try { const u = URL.createObjectURL(await apiBlob(urlApostilla(c.id))); if (w) w.location.href = u; else window.open(u, '_blank', 'noopener'); window.setTimeout(() => URL.revokeObjectURL(u), 60_000); }
    catch (e) { w?.close(); toast('error', (e as Error).message); }
  };
  const mandar = async () => {
    const r = await confirmar({ icon: 'question', title: 'Enviar la apostilla al paciente', input: 'email', inputValue: c.paciente.email ?? '', inputPlaceholder: 'correo@ejemplo.com',
      html: 'Se envía con la plantilla de Plantillas › Certificados y el documento apostillado adjunto.', confirmButtonText: 'Enviar' });
    if (!r.isConfirmed) return;
    setOcupado('enviar');
    try { toast('ok', (await enviar('enviar_apostilla', { cert_id: c.id, destino: String(r.value ?? '') })).msg); }
    catch (e) { toast('error', (e as Error).message); }
    finally { setOcupado(''); }
  };
  const quitar = async () => {
    if (!(await confirmar({ icon: 'warning', title: '¿Quitar el documento apostillado?', html: 'El certificado vuelve a «esperando el MIREX». Podrás subir otro.', confirmButtonText: 'Quitar' })).isConfirmed) return;
    setOcupado('quitar');
    try { toast('ok', (await enviar('quitar_apostilla', { cert_id: c.id })).msg); }
    catch (e) { toast('error', (e as Error).message); }
    finally { setOcupado(''); }
  };

  return (
    <Tarjeta como="section" clase={cn(CAJA, '@container')} aria-labelledby="ap-t">
      <h2 className={CAJA_TIT} id="ap-t"><Icono n="stamp" /> Apostilla</h2>
      <div className="grid grid-cols-1 items-center gap-4 text-center @md:grid-cols-carta-texto @md:text-left [&>div:first-child]:mx-auto">
        <HojaSellada estado={listo ? 'listo' : 'pendiente'} numero={c.numero} destino={c.destino} fecha={listo ? dmy(ap.archivo!.fecha) : undefined} />
        <div className="flex min-w-0 flex-col gap-2 [&>h3]:m-0 [&>h3]:text-base [&>p]:m-0 [&>p]:text-sm [&>p]:leading-normal [&>p]:text-muted-foreground">
          <h3>{listo ? 'Apostillado' : 'Esperando el MIREX'}</h3>
          <p>{listo ? `Documento apostillado subido el ${dmyHm(ap.archivo!.fecha)}.${ap.enviada_en ? ` Enviado al paciente el ${dmyHm(ap.enviada_en)}.` : ' Aún no se ha enviado al paciente.'}`
            : `Marcado para apostillar${c.destino ? ` (destino: ${c.destino})` : ''}. Cuando vuelva del MIREX, sube aquí el documento apostillado.`}</p>
          {listo && <div className="flex min-w-0 items-center gap-2 rounded-lg bg-muted p-2 text-sm [&>span]:truncate [&>svg]:size-4 [&>svg]:flex-none"><Icono n={ap.archivo!.ext === 'pdf' ? 'file-text' : 'image'} /><span title={nombre}>{nombre}</span></div>}
          <div className="flex flex-wrap justify-center gap-2 @md:justify-start">
            {listo && <Boton variante="soft" tamano="sm" icono="eye" onClick={() => void ver()}>Ver</Boton>}
            {listo && <Boton variante="ghost" tamano="sm" icono="download" onClick={() => void descargarArchivo(urlApostilla(c.id, true), nombre).catch((e: Error) => toast('error', e.message))}>Descargar</Boton>}
            {listo && activo && <Boton variante="primary" tamano="sm" icono="mail" ocupado={ocupado === 'enviar'} onClick={() => void mandar()}>Enviar al paciente</Boton>}
            {editar && activo && <>
              <input ref={inp} type="file" hidden accept="application/pdf,image/png,image/jpeg,image/webp" onChange={(e) => void subir(e.target.files?.[0])} />
              <Boton variante={listo ? 'ghost' : 'primary'} tamano="sm" icono="upload" ocupado={ocupado === 'subir'} onClick={() => inp.current?.click()}>{listo ? 'Reemplazar' : 'Subir apostillado'}</Boton>
            </>}
            {editar && listo && <Boton variante="ghost" tamano="sm" icono="trash-2" ocupado={ocupado === 'quitar'} onClick={() => void quitar()}>Quitar</Boton>}
          </div>
        </div>
      </div>
    </Tarjeta>
  );
}
