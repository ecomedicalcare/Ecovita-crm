import { Input } from '@/components/ui/input';
import { useEffect, useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import type { EnlaceTv } from '@ecovita/shared';
import { Boton, BotonEnlace, Icono, Modal, confirmar, toast } from '@/kit';
import { ErrorApi } from '@/lib/api';
import { crearEnlaceTv, enlaceTv, llamadoPrueba, urlTv } from '../api';
import { COMP } from './clases';
import { copiarTexto } from '@/lib/portapapeles';

/**
 * «Pantalla para la sala» (agenda-tv-compartir.js): llevar la pantalla de turnos a cualquier equipo con su enlace
 * (no pide iniciar sesión): copiar, abrir, correo, WhatsApp, compartir y un QR hecho aquí mismo (el enlace lleva la
 * clave de la pantalla y no sale del navegador). Crear / cambiar el enlace y la prueba de sonido: «Configurar el sistema».
 */
export function CompartirTv({ abierto, onCerrar, puedeLlamar }: { abierto: boolean; onCerrar: () => void; puedeLlamar: boolean }) {
  const [e, setE] = useState<EnlaceTv | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [copiado, setCopiado] = useState(false);
  useEffect(() => { if (abierto) enlaceTv().then(setE).catch(() => setE({ compartir: false, token: null, clinica: 'la clínica' })); }, [abierto]);
  const url = e?.token ? urlTv(e.token) : '';
  const qr = useMemo(() => {
    if (!url) return '';
    const q = qrcode(0, 'M'); q.addData(url); q.make();
    return q.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
  }, [url]);

  const crear = async (cambiar: boolean) => {
    if (cambiar && !(await confirmar({ icon: 'warning', title: '¿Cambiar el enlace de la pantalla?', text: 'El enlace actual deja de funcionar: las pantallas que lo tengan abierto tendrán que abrir el nuevo.', confirmButtonText: 'Sí, cambiarlo' })).isConfirmed) return;
    setOcupado(true);
    try { const r = await crearEnlaceTv(); setE((x) => x && { ...x, token: r.token }); toast('ok', cambiar ? 'Enlace cambiado: el anterior ya no funciona.' : r.msg); }
    catch (er) { toast('error', er instanceof ErrorApi ? er.message : 'No se pudo crear el enlace.'); }
    finally { setOcupado(false); }
  };
  const copiar = async () => {
    try { await copiarTexto(url); setCopiado(true); setTimeout(() => setCopiado(false), 1800); }
    catch { (document.getElementById('agTvUrl') as HTMLInputElement | null)?.select(); toast('info', 'Cópialo a mano (Ctrl + C).'); }
  };
  const asunto = `Pantalla de turnos · ${e?.clinica ?? ''}`;
  const texto = `Abre este enlace en el TV, la tablet o la PC de la sala de espera para ver los turnos de ${e?.clinica ?? 'la clínica'}:`;
  const prueba = async () => {
    try { toast('ok', (await llamadoPrueba()).msg); } catch (er) { toast('error', er instanceof ErrorApi ? er.message : 'No se pudo enviar la prueba.'); }
  };

  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Pantalla para la sala" subtitulo="Turnos en el TV o la tablet de la sala de espera" icono="monitor" tamano={url ? 'lg' : undefined}>
      {!e ? <p className={COMP.txt}>Cargando…</p> : !e.compartir ? (
        <div className={COMP.raiz}>
          <p className={COMP.txt}>Se abre con tu sesión en este equipo. Para llevarla a un TV o una tablet sin iniciar sesión hace falta el enlace de la pantalla, que comparte quien administra el sistema.</p>
          <div className={COMP.acc}><BotonEnlace variante="primary" icono="monitor" href={urlTv()} target="_blank" rel="noopener">Abrir aquí</BotonEnlace></div>
        </div>
      ) : !url ? (
        <div className={COMP.raiz}>
          <p className={COMP.txt}>Todavía no hay un enlace para la pantalla. Créalo y podrás enviarlo por correo o WhatsApp, o escanear el código QR desde la tablet.</p>
          <div className={COMP.acc}>
            <Boton variante="primary" icono="link" ocupado={ocupado} onClick={() => void crear(false)}>Crear enlace</Boton>
            <BotonEnlace variante="ghost" icono="monitor" href={urlTv()} target="_blank" rel="noopener">Ver con mi sesión</BotonEnlace>
          </div>
        </div>
      ) : (
        <div className={COMP.raiz}>
          <div className={COMP.fila}>
            <figure className={COMP.qr}>
              <span className={COMP.qrImagen} dangerouslySetInnerHTML={{ __html: qr }} role="img" aria-label="Código QR del enlace de la pantalla" />
              <figcaption className={COMP.qrPie}>Escanéalo con la tablet o el celular</figcaption>
            </figure>
            <div className={COMP.col}>
              <label className={COMP.etiqueta} htmlFor="agTvUrl">Enlace de la pantalla (no pide iniciar sesión)</label>
              <div className={COMP.url}>
                <Input id="agTvUrl" value={url} readOnly spellCheck={false} onFocus={(x) => x.target.select()} />
                <Boton variante="primary" tamano="sm" icono={copiado ? 'check' : 'copy'} onClick={() => void copiar()}>{copiado ? 'Enlace copiado' : 'Copiar enlace'}</Boton>
              </div>
              <div className={COMP.acc}>
                <BotonEnlace variante="ghost" tamano="sm" icono="external-link" href={url} target="_blank" rel="noopener">Abrir pantalla</BotonEnlace>
                <BotonEnlace variante="ghost" tamano="sm" icono="mail" href={`mailto:?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(`${texto}\r\n\r\n${url}`)}`}>Correo</BotonEnlace>
                <BotonEnlace variante="ghost" tamano="sm" icono="message-circle" href={`https://wa.me/?text=${encodeURIComponent(`${texto}\n${url}`)}`} target="_blank" rel="noopener">WhatsApp</BotonEnlace>
                {typeof navigator.share === 'function' && <Boton variante="ghost" tamano="sm" icono="send" onClick={() => void navigator.share({ title: asunto, text: texto, url }).catch(() => undefined)}>Compartir</Boton>}
                {puedeLlamar && <Boton variante="ghost" tamano="sm" icono="bell" onClick={() => void prueba()}>Probar sonido</Boton>}
              </div>
              <ul className={COMP.pasos}>
                <li><Icono n="monitor-smartphone" /> En el TV, la tablet o la PC: abre el navegador y entra al enlace (o ábrelo desde el correo).</li>
                <li><Icono n="maximize" /> Doble toque para pantalla completa; un toque o «OK» en el control activa la voz.</li>
              </ul>
            </div>
          </div>
          <p className={COMP.nota}><Icono n="shield" />
            <span>Quien tenga el enlace ve la pantalla de turnos (solo lo que se configuró mostrar). Si se compartió con quien no debía, cámbialo: el anterior deja de funcionar.</span>
            <Boton variante="ghost" tamano="sm" icono="refresh-cw" ocupado={ocupado} onClick={() => void crear(true)}>Cambiar enlace</Boton>
          </p>
        </div>
      )}
    </Modal>
  );
}
