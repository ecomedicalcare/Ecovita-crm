import { useState } from 'react';
import { Apilado, Boton, Campo as CampoKit, Icono, Interruptor, Modal, PadFirma, toast } from '@/kit';
import { cn } from '@/lib/utils';
import * as api from '../api';
import { LogoClinica, type Imgs } from './Datos';
import { Campo, Fila, Imagen, Medida, Tarjeta, srcImg } from './piezas';
import type { BorradorCl } from './useBorradorCl';
import type { ImagenClinica } from '@ecovita/shared';
import { AYUDA, CAMPOS, MEDIDAS } from '../clases';

/**
 * Mi empresa › Firma y sello = tarjetas Director y firma (los logos pasaron a Identidad en documentos, logo-2), Sello institucional y «Así se ve en el PDF» de la pestaña
 * Clínica del CRM. La firma se puede dibujar en pantalla (se recorta al trazo y se guarda como PNG, igual que subirla).
 */
type P = { b: BorradorCl; img: Imgs; setImg: (k: ImagenClinica, v: string | null) => void };

/** Recorta el dibujo al trazo con un margen (recortar() de configuracion-clinica.js). */
async function recortar(png: string): Promise<Blob | null> {
  const im = new Image(); im.src = png; await im.decode();
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const x = c.getContext('2d')!; x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y += 2) for (let i = 0; i < c.width; i += 2) {
    if (d[(y * c.width + i) * 4 + 3]! > 10) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  if (x1 <= x0 || y1 <= y0) return null;
  const m = 16; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(c.width, x1 + m); y1 = Math.min(c.height, y1 + m);
  const o = document.createElement('canvas'); o.width = x1 - x0; o.height = y1 - y0;
  o.getContext('2d')!.drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
  return new Promise((r) => o.toBlob(r, 'image/png'));
}

function DibujarFirma({ abierto, onCerrar, onListo }: { abierto: boolean; onCerrar: () => void; onListo: (src: string) => void }) {
  const [png, setPng] = useState(''), [ocupado, setOcupado] = useState(false);
  const usar = async () => {
    setOcupado(true);
    try {
      const blob = await recortar(png);
      if (!blob) return;
      const r = await api.subirImagen('clinic_director_firma_path', blob, 900);
      onListo(r.imagen); toast('ok', r.mensaje); onCerrar();
    } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Firma del director" subtitulo="Firma con el dedo, el lápiz o el ratón dentro del recuadro." icono="pen-tool"
      pie={<><Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="check" disabled={!png} ocupado={ocupado} onClick={() => void usar()}>Usar firma</Boton></>}>
      {abierto && <PadFirma titulo="Firma del director médico" alto={200} onCambio={setPng} />}
    </Modal>
  );
}

export function SeccionFirma({ b, img, setImg }: P) {
  const a = b.aj!, [pad, setPad] = useState(false);
  const legalOk = !!img.clinic_sello_path;
  return (
    <Apilado>
      <Tarjeta id="cfgDirector" icono="stethoscope" tinte="violet" titulo="Director médico y firma institucional" desc="Datos del director que firma los documentos. Los logos están en Identidad en documentos.">
        <div className={CAMPOS}>
          <Campo b={b} k="clinic_director" etiqueta="Nombre del director médico" ph="Dr. Nombre Apellido" />
          <Campo b={b} k="clinic_exequatur" etiqueta="Número de Exequátur" ph="XXXXXX" />
          <Campo b={b} k="clinic_director_cmd" etiqueta="CMD (Colegio Médico Dominicano)" ph="CMD-XXXXX" />
          <Campo b={b} k="clinic_director_cargo" etiqueta="Cargo del director" ph="Director Médico" />
        </div>
        <Imagen clave="clinic_director_firma_path" titulo="Firma digital del director médico" firma src={img.clinic_director_firma_path} onCambio={(v) => setImg('clinic_director_firma_path', v)}
          extra={<Boton variante="ghost" tamano="sm" icono="pen-tool" onClick={() => setPad(true)}>Dibujar aquí</Boton>}
          hint="PNG/JPG con fondo transparente · Máx. 1 MB · Se carga automáticamente en documentos legales y consentimientos. Se guarda en la carpeta privada." />
      </Tarjeta>

      <Tarjeta id="cfgSello" icono="stamp" tinte="teal" titulo="Sello institucional" desc="Sello oficial de la clínica, usado en el pie de informes, certificados y recetas.">
        <Imagen clave="clinic_sello_path" titulo="Sello de la clínica (documentos / informes)" circulo vacio="stamp" src={img.clinic_sello_path} onCambio={(v) => setImg('clinic_sello_path', v)}
          hint={<>PNG con fondo transparente · Máx. 1 MB · Imagen circular recomendada.<br />Se usa en el pie de informes médicos, certificados y recetas. Se guarda en la carpeta privada.</>} />
        <div className={MEDIDAS}><Medida b={b} k="clinic_sello_size_mm" etiqueta="Tamaño en PDF (mm)" min={10} max={60} />
          <small className={AYUDA}>Recomendado: 25 mm · El sello se dibuja circular en el PDF.</small></div>
        <Fila titulo="Mostrar sello institucional en documentos" desc="Aplica a Nota de Evolución, Informes PACS y demás módulos que usan el sello de la clínica">
          <Interruptor checked={a.clinic_sello_mostrar} onChange={(e) => b.poner('clinic_sello_mostrar', e.target.checked)} aria-label="Mostrar sello institucional" /></Fila>
        <div className="flex min-w-0 flex-col gap-4 rounded-2xl border border-dashed border-border p-4">
          <Fila titulo={<><Icono n="file-signature" /> Mostrar sello en documentos legales</>} desc="Consentimiento informado y demás documentos médico-legales (en pantalla y en el PDF firmado). Se guarda al instante.">
            <Interruptor checked={a.clinic_sello_legal_mostrar} onChange={(e) => void b.selloLegal(e.target.checked, a.clinic_sello_legal_mm)} aria-label="Sello en documentos legales" /></Fila>
          <div className={MEDIDAS}>
            <CampoKit etiqueta="Tamaño en documentos legales (mm)" className="w-56 max-w-full" type="number" min={20} max={55} value={a.clinic_sello_legal_mm} onChange={(e) => b.poner('clinic_sello_legal_mm', Number(e.target.value))}
                onBlur={(e) => void b.selloLegal(a.clinic_sello_legal_mostrar, Math.max(20, Math.min(55, Math.round(Number(e.target.value)) || 44)))} />
            <small className={AYUDA}>Recomendado: <b>44 mm</b> (rango útil 40–48). El sello va al centro, entre las firmas; en hoja Carta cabe hasta 55 mm.</small>
          </div>
          <div className="flex min-w-0 items-center gap-4 max-sm:flex-col max-sm:items-start">
            <span className="grid sello-real flex-none place-items-center overflow-hidden rounded-full border border-dashed border-border bg-papel text-xs text-cfg-oscuro-texto [&_img]:size-full [&_img]:object-contain" style={{ ['--mm' as string]: a.clinic_sello_legal_mm }}>{legalOk ? <img src={srcImg(img.clinic_sello_path)!} alt="Sello a tamaño real" /> : <span>Sin sello</span>}</span>
            <small className={AYUDA}><Icono n="ruler" /> Vista previa a <b>tamaño real</b> ({a.clinic_sello_legal_mm} mm). Para que se vea nítido al imprimir, sube el PNG con fondo transparente de al menos
              <b> 600 × 600 px</b> (a 44 mm, 300 ppp = 520 px).</small>
          </div>
        </div>
      </Tarjeta>

      <Tarjeta id="cfgMembrete" icono="file-text" titulo="Así se ve en el PDF" desc="Membrete, firma del director y sello con los datos de arriba. Cambia mientras escribes, subes o mueves los tamaños.">
        <div className="mx-auto flex aspect-carta w-136 max-w-full flex-col gap-2 rounded-md bg-papel px-7 py-6 text-xs text-cfg-oscuro shadow-hoja" aria-label="Vista previa del membrete">
          <div className="flex items-center gap-3 border-b-2 border-cfg-membrete pb-2">
            {a.clinic_logo_mostrar && <span className="grid h-11 logo-hoja place-items-center font-extrabold text-cfg-membrete [&_img]:max-h-full [&_img]:max-w-full [&_img]:object-contain" style={{ ['--w' as string]: a.clinic_logo_width_mm }}><LogoClinica b={b} img={img} /></span>}
            <div className="min-w-0 flex-1"><b>{a.clinic_name}</b><small className="block text-papel-tenue italic">{a.clinic_slogan}</small></div>
            <div className="text-right text-papel-tenue">RNC {a.clinic_rnc}<br />{a.clinic_phone}</div>
          </div>
          <b className="mt-2 mb-1 text-center tracking-widest">CERTIFICADO MÉDICO</b>
          {[1, 1, 0, 1, 1, 0].map((largo, i) => <i key={i} className={cn('block h-2 rounded bg-papel-linea', !largo && 'w-2/3')} />)}
          <div className="mt-auto flex items-end justify-between gap-4">
            <div className="flex flex-col items-center gap-1"><span className="grid h-10 place-items-center [&_img]:max-h-full [&_img]:max-w-32">{img.clinic_director_firma_path && <img src={srcImg(img.clinic_director_firma_path)!} alt="" />}</span>
              <u className="min-w-36 border-t border-papel-tenue/50 pt-1 text-center text-2xs no-underline">{a.clinic_director}<br />{a.clinic_director_cargo} · Exeq. {a.clinic_exequatur}</u></div>
            {a.clinic_sello_mostrar && <span className="grid sello-hoja place-items-center overflow-hidden rounded-full border border-dashed border-papel-linea [&_img]:size-full [&_img]:object-contain" style={{ ['--mm' as string]: a.clinic_sello_size_mm }}>{img.clinic_sello_path && <img src={srcImg(img.clinic_sello_path)!} alt="" />}</span>}
          </div>
          <div className="border-t border-papel-linea pt-1 text-center text-2xs text-cfg-oscuro-texto">{a.clinic_address}</div>
        </div>
        <small className={AYUDA}>Vista aproximada: cada documento (certificado, indicación, evaluación, PACS) acomoda el contenido a su manera.</small>
      </Tarjeta>
      <DibujarFirma abierto={pad} onCerrar={() => setPad(false)} onListo={(v) => setImg('clinic_director_firma_path', v)} />
    </Apilado>
  );
}
