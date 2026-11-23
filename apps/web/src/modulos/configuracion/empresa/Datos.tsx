import type { ImagenClinica } from '@ecovita/shared';
import { Icono } from '@/kit';
import { MARCA } from '@/marco/marca';
import { Campo, Imagen, Medida, Tarjeta, srcImg } from './piezas';
import type { BorradorCl } from './useBorradorCl';

/**
 * Mi empresa › Datos y logos = las tarjetas Identidad, Logos del sidebar, Contacto y Redes de la pestaña Clínica del CRM
 * (RONDA 43), con sus vistas previas en vivo (tarjeta de la clínica, menú claro/oscuro, pie de los correos, WhatsApp).
 * Los logos del menú son los de la marca propia: sin subir ninguno, el menú muestra la marca Ecognia.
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

function Menu({ modo, b, img }: { modo: 'claro' | 'oscuro'; b: BorradorCl; img: Imgs }) {
  const a = b.aj!, osc = modo === 'oscuro';
  const logo = srcImg(osc ? img.marca_logo_white_path || img.marca_logo_path : img.marca_logo_path) ?? (osc ? MARCA.logoBlancoSinPunto : MARCA.logoSinPunto);
  const ico = srcImg(osc ? img.marca_icono_white_path || img.marca_icono_path || img.marca_logo_white_path : img.marca_icono_path || img.marca_logo_path);
  const propio = !!img.marca_logo_path;
  return (
    <div className={`cfg-menu is-${modo}`}>
      <div className="cfg-menu__abierto"><span className="cfg-menu__logo" style={propio ? { width: a.logo_sidebar_width_px * 0.62, height: a.logo_sidebar_height_px * 0.62 } : undefined}>
        <img src={logo} alt="" /></span><i /><i /><i className="is-corto" /><i /></div>
      <div className="cfg-menu__cerrado"><span className="cfg-menu__ico" style={{ width: a.logoadmin_width_px * 0.62, height: a.logoadmin_width_px * 0.62 }}>
        <img src={ico ?? (osc ? MARCA.letra : MARCA.icono)} alt="" /></span><i /><i /><i /></div>
      <small>Menú {modo}</small>
    </div>
  );
}

export function SeccionDatos({ b, img, setImg }: P) {
  const a = b.aj!, nom = nombreDe(b);
  const mapaOk = /^https?:\/\/.+/i.test(a.clinic_maps_url.trim());
  const wa = a.clinic_whatsapp.replace(/\D/g, ''), waOk = wa.length >= 10;
  const red = (k: string, p: RegExp) => { const v = (a as unknown as Record<string, string>)[k]!.trim(); return !v ? '' : p.test(v) ? 'bien' : 'mal'; };
  return (
    <div className="ck-apilado">
      <Tarjeta id="cfgIdentidad" icono="hospital" titulo="Identidad de la clínica" desc="Nombre, RNC y datos que aparecen en documentos oficiales y PDFs">
        <div className="cfg-split">
          <div className="ck-grid">
            <Campo b={b} k="clinic_name" etiqueta="Nombre legal" req hint="Aparece en facturas y documentos legales" />
            <Campo b={b} k="clinic_nombre_com" etiqueta="Nombre comercial" />
            <Campo b={b} k="clinic_rnc" etiqueta="RNC" req ph="0-00-00000-0" />
            <Campo b={b} k="clinic_especialidad" etiqueta="Especialidad principal" />
            <Campo b={b} k="clinic_address" etiqueta="Dirección" area full />
            <Campo b={b} k="clinic_habilitacion" etiqueta="Habilitación del MSP" nuevo max={60} ph="Nº de habilitación" hint="Número de la habilitación del Ministerio de Salud Pública" />
            <Campo b={b} k="clinic_maps_url" etiqueta="Ubicación en el mapa" nuevo tipo="url" max={500} ph="Pega el enlace de Google Maps" estado={!a.clinic_maps_url.trim() ? '' : mapaOk ? 'bien' : 'mal'}
              hint={!a.clinic_maps_url.trim() ? 'Compártelo desde Google Maps › Compartir › Copiar enlace' : mapaOk ? '✓ Enlace listo: la tarjeta muestra «Ver en el mapa»' : 'Debe empezar con https:// (cópialo desde Google Maps)'} />
          </div>
          <aside className="cfg-prev" aria-label="Tarjeta de la clínica, en vivo">
            <div className="cfg-prev__t">Tarjeta de la clínica · en vivo</div>
            <div className="cfg-tarjeta">
              <div className="cfg-tarjeta__r"><span className="cfg-tarjeta__logo"><LogoClinica b={b} img={img} /></span>
                <div><b>{nom}</b><small>{a.clinic_especialidad}</small></div></div>
              <div className="cfg-tarjeta__d">
                <span>RNC {a.clinic_rnc}{a.clinic_habilitacion.trim() && <> · Hab. MSP {a.clinic_habilitacion}</>}</span>
                <span><Icono n="map-pin" /> {a.clinic_address}</span>
                <span><Icono n="phone" /> {a.clinic_phone} · {a.clinic_email}</span>
              </div>
              {mapaOk && <a className="cfg-tarjeta__mapa" href={a.clinic_maps_url} target="_blank" rel="noopener noreferrer"><Icono n="map" /> Ver en el mapa</a>}
            </div>
          </aside>
        </div>
      </Tarjeta>

      <Tarjeta id="cfgMarca" icono="image" titulo="Logos del menú" desc="Los logos del menú lateral, en modo claro y oscuro. Sin logo propio, el menú muestra la marca Ecognia">
        <div className="cfg-menus" aria-label="Así se ve el menú lateral"><Menu modo="claro" b={b} img={img} /><Menu modo="oscuro" b={b} img={img} /></div>
        <p className="cfg-nota"><b><Icono n="ruler" /> Medidas recomendadas</b><br />
          Los logos se muestran dentro de una caja de tamaño fijo y se ajustan solos, sin deformarse. <b>Logo del menú abierto</b>: 170×64 px (hasta 240 de
          ancho si es muy horizontal), PNG con fondo transparente. <b>Ícono del menú cerrado</b>: 54×54 px; 58 es el máximo que cabe.</p>
        <div className="ck-grid">
          <Imagen clave="marca_logo_path" titulo="Logo del menú abierto · modo claro" src={img.marca_logo_path} onCambio={(v) => setImg('marca_logo_path', v)} hint="PNG con fondo transparente · Máx 2 MB" />
          <Imagen clave="marca_logo_white_path" titulo="Logo del menú abierto · modo oscuro" oscuro src={img.marca_logo_white_path} onCambio={(v) => setImg('marca_logo_white_path', v)} hint="PNG con líneas claras/blancas · Máx 2 MB" />
        </div>
        <div className="cfg-dims"><Medida b={b} k="logo_sidebar_width_px" etiqueta="Ancho (px)" min={80} max={240} /><Medida b={b} k="logo_sidebar_height_px" etiqueta="Alto (px)" min={30} max={100} />
          <small className="cfg-hint">Recomendado: 170×64. El menú abierto deja ~220 px libres.</small></div>
        <div className="ck-grid">
          <Imagen clave="marca_icono_path" titulo="Ícono del menú cerrado · modo claro" src={img.marca_icono_path} onCambio={(v) => setImg('marca_icono_path', v)} hint="PNG, JPG · Máx 2 MB" />
          <Imagen clave="marca_icono_white_path" titulo="Ícono del menú cerrado · modo oscuro" oscuro src={img.marca_icono_white_path} onCambio={(v) => setImg('marca_icono_white_path', v)} hint="PNG, JPG · Máx 2 MB" />
        </div>
        <div className="cfg-dims"><Medida b={b} k="logoadmin_width_px" etiqueta="Ancho (px)" min={30} max={58} /><Medida b={b} k="logoadmin_height_px" etiqueta="Alto (px)" min={30} max={58} />
          <small className="cfg-hint">Recomendado: 54×54. El menú cerrado mide 70 px: 58 es el máximo sin tocar los bordes.</small></div>
      </Tarjeta>

      <Tarjeta id="cfgContacto" icono="phone" tinte="teal" titulo="Contacto y comunicaciones" desc="Teléfonos, correo y redes que se usan en notificaciones y documentos">
        <div className="cfg-split">
          <div className="ck-grid">
            <Campo b={b} k="clinic_phone" etiqueta="Teléfono fijo" ph="(809) 000-0000" />
            <Campo b={b} k="clinic_whatsapp" etiqueta="WhatsApp" ph="+1 (829) 000-0000" />
            <Campo b={b} k="clinic_email" etiqueta="Correo institucional" tipo="email" />
            <Campo b={b} k="clinic_website" etiqueta="Sitio web" ph="https://..." />
            <Campo b={b} k="clinic_slogan" etiqueta="Slogan" ph="Opcional" />
          </div>
          <aside className="cfg-prev" aria-label="Pie de los correos, en vivo">
            <div className="cfg-prev__t">Pie de los correos · en vivo</div>
            <div className="cfg-correo"><b>{nom}</b><small>{a.clinic_slogan}</small><hr />
              <span>{a.clinic_phone} · {a.clinic_email}</span><span>{a.clinic_website}</span>
              <div className="cfg-correo__redes">{REDES.filter(([k, , , , p]) => red(k, p) === 'bien').map(([k, t, c, x]) => (
                <a key={k} href={(a as unknown as Record<string, string>)[k]} target="_blank" rel="noopener noreferrer" title={t} style={{ background: c }}>{x}</a>))}</div>
            </div>
            <div className={`cfg-wa${waOk ? ' is-ok' : ''}`}><span><Icono n="message-circle" /></span>
              <div><b>Botón de WhatsApp</b><small>{waOk ? `wa.me/${wa.length === 10 ? `1${wa}` : wa} · abre el chat de la clínica` : 'Escribe el número con código de área'}</small></div></div>
          </aside>
        </div>
      </Tarjeta>

      <Tarjeta id="cfgRedes" icono="globe" tinte="teal" titulo="Redes sociales" desc="Enlaces que se muestran en documentos legales y otros módulos públicos">
        <div className="ck-grid">
          {REDES.map(([k, t, , , p]) => {
            const e = red(k, p);
            return <Campo key={k} b={b} k={k as 'clinic_facebook'} etiqueta={t === 'X' ? 'X (Twitter)' : t} ph={`https://${t === 'X' ? 'x' : t.toLowerCase()}.com/...`} estado={e as 'bien' | 'mal' | ''}
              hint={e === 'mal' ? `No parece un enlace de ${t} (debe empezar con https://)` : undefined} />;
          })}
        </div>
      </Tarjeta>
    </div>
  );
}
