import { Alternar, BotonEnlace, CampoArea, CampoNumero, Icono, Interruptor, Rotulo } from '@/kit';
import { cn } from '@/lib/utils';
import { CatalogoEspecialidades } from '../../medicos/Especialidades';
import { Fila, Tarjeta } from '../empresa/piezas';
import { MarcoSeccion, useSeccion, type Seccion } from './useSeccion';
import { AYUDA, CON_PREVIA } from '../clases';

/** Raya gris de texto de relleno en la miniatura de la ficha (la corta mide 55 %). */
const RAYA = 'block h-1 rounded-xs bg-papel-linea';
/** Sello de la miniatura: círculo de doble línea, un poco girado. */
const SELLO = 'grid size-6.5 place-items-center rounded-full border-2 border-double text-ficha-xs font-extrabold not-italic -rotate-8';

/**
 * Servicios y operación › Médicos y especialidades = pestaña «especialidades» del CRM (RONDA 12): el catálogo de
 * especialidades (se guarda al momento, como en el CRM), perfiles de médico, la ficha médica en PDF (que ya se genera
 * en Ecognia) y los tamaños de la firma y el sello del médico, que usan TODOS los PDF del sistema.
 */
const FICHA: [string, string, string, string][] = [
  ['ficha_medica_mostrar_horarios', 'clock', 'Mostrar horarios de atención', 'Incluye la tabla de horarios activos del médico'],
  ['ficha_medica_mostrar_notas', 'file-text', 'Mostrar notas internas', 'Incluye el campo de notas registrado en el perfil del médico'],
  ['ficha_medica_mostrar_sello_centro', 'hospital', 'Mostrar sello del centro', 'Sello de la clínica junto a la firma del director médico'],
  ['ficha_medica_mostrar_sello_medico', 'stamp', 'Mostrar sello del médico', 'Sello personal del médico, si fue cargado'],
  ['ficha_medica_mostrar_firma', 'signature', 'Mostrar firma digital', 'Firma digital del médico, si fue cargada'],
];

function Mm({ s, k, l, min, max }: { s: Seccion; k: string; l: string; min: number; max: number }) {
  return (
    <CampoNumero etiqueta={l} unidad="mm" ayuda={`De ${min} a ${max} mm.`} min={min} max={max} valor={s.b<number>(k)} onCambiar={(v) => s.poner(k, Math.max(min, Math.min(max, Math.round(Number(v)) || min)))} />
  );
}

function Hoja({ s }: { s: Seccion }) {
  const on = (k: string) => s.b<boolean>(k), a4 = s.b<string>('ficha_medica_formato_papel') === 'A4';
  return (
    <figure className={cn('m-0 flex w-full max-w-80 flex-col gap-2 rounded-md bg-papel p-4 text-ficha text-papel-texto shadow-hoja transition-[aspect-ratio] duration-300 xl:sticky xl:top-20 xl:max-w-none', a4 ? 'aspect-a4' : 'aspect-carta')} aria-label="Vista previa de la ficha">
      <div className="flex items-center gap-2 border-b-2 border-ficha pb-1.5"><i className="size-6 rounded-sm bg-ficha-borde" /><span className="flex flex-1 flex-col gap-0.5"><b className={RAYA} /><u className={cn(RAYA, 'w-3/5')} /></span><em className="font-extrabold text-cfg-oscuro not-italic">Ficha Médica Oficial</em></div>
      <div className="flex items-center gap-2 rounded-sm border border-ficha-borde bg-ficha-fondo p-1.5"><span className="grid size-6.5 place-items-center rounded-full bg-ficha font-extrabold text-white">DR</span><div className="flex flex-col"><b className="text-cfg-oscuro">Dr. Médico Ejemplo</b><small className="text-ficha-sm text-ficha">Radiología · Exeq. 000-00</small></div></div>
      <div className="flex flex-col gap-0.75"><u className={RAYA} /><u className={RAYA} /><u className={cn(RAYA, 'w-11/20')} /></div>
      {on('ficha_medica_mostrar_horarios') && <div className="flex flex-col gap-0.75"><small className="text-ficha-xs font-extrabold tracking-wider text-ficha uppercase">Horarios</small><u className={RAYA} /><u className={cn(RAYA, 'w-11/20')} /></div>}
      {on('ficha_medica_mostrar_notas') && <div className="flex flex-col gap-0.75"><small className="text-ficha-xs font-extrabold tracking-wider text-ficha uppercase">Notas internas</small><u className={cn(RAYA, 'w-11/20')} /></div>}
      {(on('ficha_medica_mostrar_firma') || on('ficha_medica_mostrar_sello_medico')) && <div className="flex items-center justify-around text-ficha-tinta [&_svg]:h-5 [&_svg]:w-14">
        {on('ficha_medica_mostrar_firma') && <svg viewBox="0 0 120 40" aria-hidden="true"><path d="M5 30 C 20 5, 30 35, 45 18 S 70 30, 80 12 S 105 28, 115 15" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>}
        {on('ficha_medica_mostrar_sello_medico') && <i className={cn(SELLO, 'border-ficha-tinta text-ficha-tinta')}>Sello</i>}</div>}
      <div className="mt-auto flex items-end justify-between border-t-2 border-ficha pt-1.5"><span className="flex flex-col"><b>Director médico</b><small className="text-ficha-xs text-papel-tenue">Certifica esta ficha</small></span>{on('ficha_medica_mostrar_sello_centro') && <i className={cn(SELLO, 'border-ficha-sello text-ficha-sello')}>Centro</i>}</div>
      <p className="m-0 text-center text-ficha-xs wrap-anywhere text-papel-tenue">{s.b<string>('ficha_medica_pie_texto')}</p>
      <figcaption className="text-center text-2xs text-papel-tenue">{a4 ? 'A4' : 'Carta'} · a escala</figcaption>
    </figure>
  );
}

function Tamanos({ s }: { s: Seccion }) {
  const px = (mm: number) => `${mm * 0.16}rem`, b = (k: string) => s.b<number>(k);
  return (
    <Tarjeta id="cfgMdTam" icono="pen-line" tinte="violet" titulo="Firma y sello del médico — tamaños en PDF" desc="Se aplican en todos los documentos con la firma o el sello de un médico. El sello institucional se configura en Mi empresa › Firma y sello.">
      <div className={CON_PREVIA}>
        <div className="grid min-w-0 grid-cols-1 content-start gap-4 sm:grid-cols-2">
          <Mm s={s} k="firma_medico_width_mm" l="Firma — ancho" min={20} max={90} /><Mm s={s} k="firma_medico_height_mm" l="Firma — alto" min={6} max={30} />
          <Mm s={s} k="sello_medico_size_mm" l="Sello circular — diámetro" min={10} max={50} />
          <Mm s={s} k="sello_medico_ancho_mm" l="Sello rectangular — ancho" min={10} max={60} /><Mm s={s} k="sello_medico_alto_mm" l="Sello rectangular — alto" min={10} max={60} />
        </div>
        <figure className="m-0 flex flex-col items-center gap-4 rounded-2xl bg-papel p-4 text-ficha-tinta shadow-hoja" aria-label="Tamaños a escala">
          <span className="block border-b border-papel-tenue transition-[width,height] duration-200 [&_svg]:size-full" style={{ width: px(b('firma_medico_width_mm')), height: px(b('firma_medico_height_mm')) }}><svg viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden="true"><path d="M5 30 C 20 5, 30 35, 45 18 S 70 30, 80 12 S 105 28, 115 15" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg></span>
          <span className="flex items-center gap-4 [&_i]:grid [&_i]:place-items-center [&_i]:border-2 [&_i]:border-double [&_i]:border-ficha-tinta [&_i]:text-ficha-sm [&_i]:font-extrabold [&_i]:not-italic [&_i]:transition-[width,height] [&_i]:duration-200">
            <i className="rounded-full" style={{ width: px(b('sello_medico_size_mm')), height: px(b('sello_medico_size_mm')) }}>Circular</i>
            <i className="rounded-sm" style={{ width: px(b('sello_medico_ancho_mm')), height: px(b('sello_medico_alto_mm')) }}>Rectangular</i></span>
          <figcaption className="text-center text-2xs text-papel-tenue">A escala de la hoja · la forma de cada sello se elige en la ficha del médico</figcaption>
        </figure>
      </div>
      <small className={AYUDA}><Icono n="lightbulb" /> Lo usan la evaluación médica, la nota de evolución, los certificados, recetas e indicaciones, PACS y la ficha médica.</small>
    </Tarjeta>
  );
}

export function Medicos() {
  const s = useSeccion('especialidades');
  return (
    <MarcoSeccion s={s} titulo="opciones de médicos">{() => <>
      <Tarjeta id="cfgMdEsp" icono="stethoscope" tinte="amber" titulo="Especialidades médicas" desc="Catálogo que se elige en la ficha de cada médico. Una especialidad en uso no se borra: se desactiva. Se guarda al momento."
        extra={<BotonEnlace variante="ghost" tamano="sm" icono="users-round" href="/medicos">Abrir Médicos</BotonEnlace>}>
        <CatalogoEspecialidades />
      </Tarjeta>
      <Tarjeta id="cfgMdPerfil" icono="user-round-plus" tinte="teal" titulo="Perfiles de médico" desc="Quién puede crear el perfil de médico vinculado a un usuario">
        <Fila titulo="Cada usuario puede crear su propio perfil" desc="Muestra «Crear mi perfil» en Médicos a quien aún no tiene uno. Apagado: solo el superadministrador crea y vincula perfiles.">
          <Interruptor checked={s.b<boolean>('md_autoperfil')} onChange={(e) => s.poner('md_autoperfil', e.target.checked)} aria-label="Autoperfil de médico" /></Fila>
      </Tarjeta>
      <Tarjeta id="cfgMdFicha" icono="file-text" tinte="violet" titulo="Ficha médica (PDF)" desc="Lo que lleva la ficha del médico («Ficha en PDF» en el módulo Médicos)">
        <div className={CON_PREVIA}>
          <div className="flex min-w-0 flex-col gap-4">
            {FICHA.map(([k, ic, t, d]) => <Fila key={k} titulo={<><Icono n={ic} /> {t}</>} desc={d}><Interruptor checked={s.b<boolean>(k)} onChange={(e) => s.poner(k, e.target.checked)} aria-label={t} /></Fila>)}
            <Rotulo>Formato de papel</Rotulo>
            <Alternar etiqueta="Formato de papel" valor={s.b<string>('ficha_medica_formato_papel')} onCambiar={(v) => s.poner('ficha_medica_formato_papel', v)} opciones={[{ valor: 'Letter', etiqueta: 'Carta (Letter)' }, { valor: 'A4', etiqueta: 'A4' }]} />
            <CampoArea etiqueta="Texto del pie de página" ayuda="Aparece al final de la ficha, debajo de la certificación del director médico." rows={2} maxLength={500} value={s.b<string>('ficha_medica_pie_texto')} onChange={(e) => s.poner('ficha_medica_pie_texto', e.target.value)} />
          </div>
          <Hoja s={s} />
        </div>
      </Tarjeta>
      <Tamanos s={s} />
    </>}</MarcoSeccion>
  );
}
