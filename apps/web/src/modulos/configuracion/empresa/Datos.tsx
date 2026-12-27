import type { ImagenClinica } from '@ecovita/shared';
import { Apilado, Icono } from '@/kit';
import { cn } from '@/lib/utils';
import { Campo, Tarjeta, srcImg } from './piezas';
import type { BorradorCl } from './useBorradorCl';
import { CAMPOS, CON_PREVIA, LOGO_CELDA, MUESTRA, PREVIA, SUBTITULO } from '../clases';

/**
 * Mi empresa › Datos = las tarjetas Identidad, Contacto y Redes, con sus vistas previas en vivo (tarjeta de la clínica,
 * pie de los correos, WhatsApp). Sin «Logos del menú» (logo-1, Carlos 12-dic-2026): el menú es siempre Ecognia y el
 * logo de la clínica solo va en sus documentos.
 */
export type Imgs = Record<ImagenClinica, string | null>;
type P = { b: BorradorCl; img: Imgs; setImg: (k: ImagenClinica, v: string | null) => void };

const REDES: [string, string, string, string, RegExp][] = [
  ['clinic_facebook', 'Facebook', '#1877f2', 'f', /^https?:\/\/(www\.|m\.)?(facebook|fb)\.com\/.+/i],
  ['clinic_instagram', 'Instagram', '#dd2a7b', 'ig', /^https?:\/\/(www\.)?instagram\.com\/.+/i],
  ['clinic_twitter', 'X', '#111', 'X', /^https?:\/\/(www\.)?(x|twitter)\.com\/.+/i],
  ['clinic_tiktok', 'TikTok', '#000', 'tt', /^https?:\/\/(www\.)?tiktok\.com\/@?.+/i],
];
export const iniciales = (n: string) => n.trim().split(/[\s&]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || 'CL';
export const nombreDe = (b: BorradorCl) => b.aj!.clinic_nombre_com.trim() || b.aj!.clinic_name.trim();

export function LogoClinica({ b, img }: { b: BorradorCl; img: Imgs }) {
  const s = srcImg(img.clinic_logo_path);
  return s ? <img src={s} alt="" /> : <>{iniciales(nombreDe(b))}</>;
}

export function SeccionDatos({ b, img, setImg }: P) {
  const a = b.aj!, nom = nombreDe(b);
  const mapaOk = /^https?:\/\/.+/i.test(a.clinic_maps_url.trim());
  const wa = a.clinic_whatsapp.replace(/\D/g, ''), waOk = wa.length >= 10;
  const red = (k: string, p: RegExp) => { const v = (a as unknown as Record<string, string>)[k]!.trim(); return !v ? '' : p.test(v) ? 'bien' : 'mal'; };
  return (
    <Apilado>
      <Tarjeta id="cfgIdentidad" icono="hospital" titulo="Identidad de la clínica" desc="Nombre, RNC y datos que aparecen en documentos oficiales y PDFs">
        <div className={CON_PREVIA}>
          <div className={CAMPOS}>
            <Campo b={b} k="clinic_name" etiqueta="Nombre legal" req hint="Aparece en facturas y documentos legales" />
            <Campo b={b} k="clinic_nombre_com" etiqueta="Nombre comercial" />
            <Campo b={b} k="clinic_rnc" etiqueta="RNC" req ph="0-00-00000-0" />
            <Campo b={b} k="clinic_especialidad" etiqueta="Especialidad principal" />
            <Campo b={b} k="clinic_address" etiqueta="Dirección" area full />
            <Campo b={b} k="clinic_habilitacion" etiqueta="Habilitación del MSP" nuevo max={60} ph="Nº de habilitación" hint="Número de la habilitación del Ministerio de Salud Pública" />
            <Campo b={b} k="clinic_maps_url" etiqueta="Ubicación en el mapa" nuevo tipo="url" max={500} ph="Pega el enlace de Google Maps" estado={!a.clinic_maps_url.trim() ? '' : mapaOk ? 'bien' : 'mal'}
              hint={!a.clinic_maps_url.trim() ? 'Compártelo desde Google Maps › Compartir › Copiar enlace' : mapaOk ? '✓ Enlace listo: la tarjeta muestra «Ver en el mapa»' : 'Debe empezar con https:// (cópialo desde Google Maps)'} />
          </div>
          <aside className={PREVIA} aria-label="Tarjeta de la clínica, en vivo">
            <div className={SUBTITULO}>Tarjeta de la clínica · en vivo</div>
            <div className={MUESTRA}>
              <div className="flex items-center gap-3"><span className={cn(LOGO_CELDA, 'size-12')}><LogoClinica b={b} img={img} /></span>
                <div className="min-w-0"><b>{nom}</b><small className="block text-muted-foreground">{a.clinic_especialidad}</small></div></div>
              <div className="flex flex-col gap-1 text-muted-foreground wrap-anywhere [&_svg]:inline [&_svg]:size-3.5">
                <span>RNC {a.clinic_rnc}{a.clinic_habilitacion.trim() && <> · Hab. MSP {a.clinic_habilitacion}</>}</span>
                <span><Icono n="map-pin" /> {a.clinic_address}</span>
                <span><Icono n="phone" /> {a.clinic_phone} · {a.clinic_email}</span>
              </div>
              {mapaOk && <a className="inline-flex items-center gap-1 self-start font-bold text-primary dark:text-primary-claro no-underline" href={a.clinic_maps_url} target="_blank" rel="noopener noreferrer"><Icono n="map" /> Ver en el mapa</a>}
            </div>
          </aside>
        </div>
      </Tarjeta>

      <Tarjeta id="cfgContacto" icono="phone" tinte="teal" titulo="Contacto y comunicaciones" desc="Teléfonos, correo y redes que se usan en notificaciones y documentos">
        <div className={CON_PREVIA}>
          <div className={CAMPOS}>
            <Campo b={b} k="clinic_phone" etiqueta="Teléfono fijo" ph="(809) 000-0000" />
            <Campo b={b} k="clinic_whatsapp" etiqueta="WhatsApp" ph="+1 (829) 000-0000" />
            <Campo b={b} k="clinic_email" etiqueta="Correo institucional" tipo="email" />
            <Campo b={b} k="clinic_website" etiqueta="Sitio web" ph="https://..." />
            <Campo b={b} k="clinic_slogan" etiqueta="Slogan" ph="Opcional" />
          </div>
          <aside className={PREVIA} aria-label="Pie de los correos, en vivo">
            <div className={SUBTITULO}>Pie de los correos · en vivo</div>
            <div className={MUESTRA}><b>{nom}</b><small className="text-muted-foreground">{a.clinic_slogan}</small><hr className="my-0.5 w-full border-0 border-t border-border" />
              <span>{a.clinic_phone} · {a.clinic_email}</span><span>{a.clinic_website}</span>
              <div className="flex gap-1">{REDES.filter(([k, , , , p]) => red(k, p) === 'bien').map(([k, t, c, x]) => (
                <a key={k} href={(a as unknown as Record<string, string>)[k]} target="_blank" rel="noopener noreferrer" title={t} style={{ background: c }} className="grid size-7 place-items-center rounded-full text-2xs font-extrabold text-white no-underline">{x}</a>))}</div>
            </div>
            <div className={cn('flex items-center gap-2 rounded-2xl border border-border p-3 text-xs', waOk ? 'border-whatsapp/50' : 'border-dashed')}>
              <span className={cn('grid size-8 flex-none place-items-center rounded-full', waOk ? 'bg-whatsapp text-white' : 'bg-muted text-muted-foreground')}><Icono n="message-circle" /></span>
              <div className="min-w-0"><b>Botón de WhatsApp</b><small className="block text-muted-foreground wrap-anywhere">{waOk ? `wa.me/${wa.length === 10 ? `1${wa}` : wa} · abre el chat de la clínica` : 'Escribe el número con código de área'}</small></div></div>
          </aside>
        </div>
      </Tarjeta>

      <Tarjeta id="cfgRedes" icono="globe" tinte="teal" titulo="Redes sociales" desc="Enlaces que se muestran en documentos legales y otros módulos públicos">
        <div className={CAMPOS}>
          {REDES.map(([k, t, , , p]) => {
            const e = red(k, p);
            return <Campo key={k} b={b} k={k as 'clinic_facebook'} etiqueta={t === 'X' ? 'X (Twitter)' : t} ph={`https://${t === 'X' ? 'x' : t.toLowerCase()}.com/...`} estado={e as 'bien' | 'mal' | ''}
              hint={e === 'mal' ? `No parece un enlace de ${t} (debe empezar con https://)` : undefined} />;
          })}
        </div>
      </Tarjeta>
    </Apilado>
  );
}
