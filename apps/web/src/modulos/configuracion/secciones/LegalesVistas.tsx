import { CampoArea, Icono, Interruptor, Rotulo } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { cn } from '@/lib/utils';
import { Fila, Tarjeta } from '../empresa/piezas';
import type { Seccion } from './useSeccion';
import { CHIPS, CON_PREVIA, PREVIA } from '../clases';
import { EnlaceCorreos } from '@/modulos/plantillas/correos/EnlaceCorreos';

/**
 * Documentos legales › PDF firmado y Correo al paciente (RONDA 40b): color, papel, recuadro de verificación y nota al pie
 * con la hoja en vivo. El correo (doc-5b) se edita en Plantillas › Correos.
 */
const COLORES: [string, string][] = [['#0891b2', 'Turquesa'], ['#2563eb', 'Azul'], ['#4f46e5', 'Índigo'], ['#0f766e', 'Verde azulado'], ['#be123c', 'Granate'], ['#334155', 'Grafito']];
const PAPEL: Record<string, [string, string, number]> = { Letter: ['Carta', '8.5 × 11 in', 1.294], A4: ['A4', '210 × 297 mm', 1.414], Legal: ['Oficio', '8.5 × 14 in', 1.647] };

/** Muestra de color redonda (era .cfg-dl-color). */
const MUESTRA_COLOR = 'grid size-8 pointer-coarse:size-12 cursor-pointer place-items-center rounded-full border-2 border-card p-0 shadow-sm';
/** Rayas que hacen de texto en la hoja de ejemplo. */
const RAYA = 'block h-1 rounded-xs bg-papel-linea';
const RAYA_CLARA = 'block h-1 rounded-xs bg-papel-linea/60';

export function LegalesPdf({ s }: { s: Seccion }) {
  const c = s.b<string>('dl_pdf_color'), papel = s.b<string>('dl_pdf_papel'), on = (k: string) => s.b<boolean>(k), otro = !COLORES.some(([h]) => h === c);
  return (
    <Tarjeta id="cfgDlPdf" icono="file-text" titulo="PDF firmado" desc="Color, papel y lo que lleva el recuadro de verificación">
      <div className={CON_PREVIA}>
        <div className="flex min-w-0 flex-col gap-4">
          <Rotulo>Color del documento</Rotulo>
          <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Color del PDF">
            {COLORES.map(([h, nom]) => <button key={h} type="button" role="radio" aria-checked={c === h} aria-label={nom} title={nom} className={cn(MUESTRA_COLOR, 'bg-k', c === h && 'ring-2 ring-foreground')} style={{ ['--k' as string]: h }} onClick={() => s.poner('dl_pdf_color', h)} />)}
            <label className={cn(MUESTRA_COLOR, 'relative bg-muted text-muted-foreground [&_svg]:size-4', otro && 'ring-2 ring-foreground')} title="Otro color"><Icono n="droplet" /><input type="color" className="absolute inset-0 size-full cursor-pointer opacity-0" value={c} onChange={(e) => s.poner('dl_pdf_color', e.target.value)} aria-label="Elegir otro color" /></label>
          </div>
          <Rotulo>Papel</Rotulo>
          <div className={CHIPS} role="group" aria-label="Papel">{Object.entries(PAPEL).map(([k, [t]]) => <Chip key={k} seleccionado={papel === k} onClick={() => s.poner('dl_pdf_papel', k)}>{t}</Chip>)}</div>
          {([['dl_pdf_qr', 'Código QR de verificación', 'Lleva a la página pública que confirma el documento'], ['dl_pdf_huella', 'Huella SHA-256 completa', 'Los 64 caracteres; si lo apagas, sale solo el código corto'],
            ['dl_pdf_ip', 'Dirección IP de la firma', 'Desde dónde se firmó'], ['dl_pdf_lectura', 'Tiempo de lectura', '«Leído en modo paciente · 2 min 40 s»']] as const).map(([k, t, d]) => (
            <Fila key={k} titulo={t} desc={d}><Interruptor checked={on(k)} onChange={(e) => s.poner(k, e.target.checked)} aria-label={t} /></Fila>))}
          <CampoArea etiqueta="Nota legal al pie" ayuda="Vacía = sin nota. Te sugiero que tu asesor legal revise este texto." rows={3} maxLength={600} value={s.b<string>('dl_pdf_pie')} onChange={(e) => s.poner('dl_pdf_pie', e.target.value)} />
        </div>
        <figure className={cn(PREVIA, 'm-0')} style={{ ['--k' as string]: c }} aria-label="Vista previa del PDF">
          <div className="flex flex-col gap-2 overflow-hidden rounded-sm bg-papel p-4 text-hoja text-papel-texto shadow-hoja" style={{ aspectRatio: `1 / ${PAPEL[papel]?.[2] ?? 1.294}` }}>
            <div className="flex items-center gap-2 border-b-2 border-k pb-2"><i className="size-5 rounded-sm bg-k/20" /><span className="flex flex-1 flex-col gap-1"><b className={RAYA} /><u className={cn(RAYA, 'w-3/5')} /></span><em className="font-bold text-k not-italic">DL-2026-000123</em></div>
            <b className="text-center tracking-widest text-k">CONSENTIMIENTO INFORMADO</b>
            <div className="grid grid-cols-2 gap-1 text-ficha-sm font-bold"><span className="rounded-xs bg-k/10 p-1 text-k">DATOS DEL PACIENTE</span><span className="rounded-xs bg-k p-1 text-white">DATOS DEL DOCUMENTO</span></div>
            <div className="flex flex-col gap-1"><u className={RAYA_CLARA} /><u className={RAYA_CLARA} /><u className={RAYA_CLARA} /><u className={cn(RAYA_CLARA, 'w-1/2')} /></div>
            <div className="mt-2 grid grid-cols-2 gap-4"><span className="h-1.5 border-t border-papel-tenue" /><span className="h-1.5 border-t border-papel-tenue" /></div>
            <div className="flex items-center gap-2 rounded-sm border border-k/40 p-2">{on('dl_pdf_qr') && <span className="grid size-8 flex-none grid-cols-3 gap-px" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} className={i % 2 ? 'bg-papel-linea' : 'bg-papel-texto'} />)}</span>}
              <span className="flex min-w-0 flex-col"><b className="text-k">Verificación</b><small>{on('dl_pdf_huella') ? 'SHA-256 · 9f2c81ab44e07d13…' : 'Código 1EFAF8A5'}</small>{on('dl_pdf_ip') && <small>IP 190.0.0.10</small>}
                {on('dl_pdf_lectura') && <small>Leído en modo paciente · 2 min 40 s</small>}</span></div>
            {s.b<string>('dl_pdf_pie').trim() && <p className="m-0 text-ficha-sm text-papel-tenue">{s.b<string>('dl_pdf_pie')}</p>}
          </div>
          <figcaption className="text-center text-xs text-muted-foreground">{PAPEL[papel]?.[0]} · {PAPEL[papel]?.[1]}</figcaption>
        </figure>
      </div>
    </Tarjeta>
  );
}

/** doc-5b: el asunto y el mensaje del correo se editan ahora en Plantillas › Correos › Médico-legales. */
export function LegalesCorreo(_: { s: Seccion }) {
  return (
    <Tarjeta id="cfgDlCorreo" icono="mail" tinte="teal" titulo="Correo al paciente" desc="Lo que recibe con el PDF adjunto al pulsar «Enviar por correo»">
      <EnlaceCorreos correo="medicolegal" texto="El asunto y el mensaje se editan en Plantillas › Correos › Médico-legales. El PDF va siempre adjunto." />
    </Tarjeta>
  );
}
