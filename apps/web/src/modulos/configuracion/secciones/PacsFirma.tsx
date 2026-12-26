import { Icono, Interruptor, Rotulo, Seleccion } from '@/kit';
import { cn } from '@/lib/utils';
import { Fila, Tarjeta } from '../empresa/piezas';
import { Rango } from './Legales';
import type { Seccion } from './useSeccion';
import { AYUDA, CON_PREVIA } from '../clases';

/**
 * Configuración › PACS › Firma y sello del informe PDF, con la hoja de muestra (pasó a Tailwind en pacs-d1, Carlos
 * 22-dic-2026). La hoja es papel: blanca en claro y en oscuro, como sale el PDF (tokens --color-papel-*).
 */
/** El sello de muestra crece por escalones con los milímetros (sin medidas sueltas en línea). */
const tamSello = (mm: number) => (mm <= 20 ? 'size-8' : mm <= 30 ? 'size-10' : mm <= 40 ? 'size-12' : mm <= 50 ? 'size-14' : 'size-16');
const SELLO = 'grid -rotate-6 place-items-center rounded-full border-2 border-double text-center text-2xs leading-tight font-extrabold transition-all';

export function FirmaSello({ s }: { s: Seccion }) {
  const t = s.b<string>('pacs_pdf_sello_tipo'), mm = s.b<number>('pacs_pdf_sello_mm'), firma = s.b<boolean>('pacs_pdf_firma');
  const tam = tamSello(t === 'ambos' ? Math.min(32, mm) : mm);
  return (
    <Tarjeta id="cfgPxPdf" icono="stamp" tinte="violet" titulo="Firma y sello en el informe PDF" desc="Qué se imprime al pie del informe firmado y qué muestra la página del QR">
      <div className={CON_PREVIA}>
        <div className="flex min-w-0 flex-col gap-4">
          <Fila titulo="Mostrar la firma del médico" desc="La imagen de la firma cargada en su ficha de Médicos"><Interruptor checked={firma} onChange={(e) => s.poner('pacs_pdf_firma', e.target.checked)} aria-label="Firma del médico" /></Fila>
          <Rotulo>Sello</Rotulo>
          <Seleccion className="w-48 max-w-full self-start" valor={t} aria-label="Sello a mostrar" onCambiar={(v) => s.poner('pacs_pdf_sello_tipo', v)}
            opciones={[['medico', 'Médico'], ['clinico', 'Clínico'], ['ambos', 'Ambos'], ['ninguno', 'Ninguno']].map(([v, l]) => ({ valor: v!, etiqueta: l! }))} />
          <Rotulo><Icono n="ruler" /> Tamaño del sello</Rotulo>
          <Rango s={s} k="pacs_pdf_sello_mm" min={15} max={60} paso={1} unidad="mm" etiqueta="Tamaño del sello" />
          <small className={AYUDA}>Recomendado: 40 mm. Con «Ambos» cada sello se limita a 32 mm para que quepan juntos.</small>
          <Fila titulo="Firma y sello en «Verificar PACS»" desc="La página que abre el QR los muestra cuando el informe está firmado y vigente. Quien tenga el enlace los verá.">
            <Interruptor checked={s.b<boolean>('pacs_verificar_firma_sello')} onChange={(e) => s.poner('pacs_verificar_firma_sello', e.target.checked)} aria-label="Firma y sello en Verificar PACS" /></Fila>
        </div>
        <figure className="sticky top-20 m-0 flex aspecto-carta w-full max-w-88 flex-col gap-4 rounded-md bg-papel p-4 text-papel-texto shadow-lg max-lg:static" aria-label="Vista previa del pie del informe">
          <div className="flex flex-1 flex-col gap-2" aria-hidden="true">
            <i className="block h-2 rounded-full bg-papel-linea" /><i className="block h-2 rounded-full bg-papel-linea" /><i className="block h-2 rounded-full bg-papel-linea" /><i className="block h-1.5 w-3/5 rounded-full bg-papel-linea" />
          </div>
          <div className="flex items-end justify-between gap-2 border-t border-papel-linea pt-2">
            <span className="flex flex-col text-papel-tinta">
              <svg viewBox="0 0 120 40" aria-hidden="true" className={cn('h-8 w-24 transition-opacity', !firma && 'opacity-10')}><path d="M5 30 C 20 5, 30 35, 45 18 S 70 30, 80 12 S 105 28, 115 15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
              <b className="text-2xs text-papel-texto">Dr. Médico Ejemplo</b><small className="text-2xs text-papel-tenue">Radiólogo · Exeq. 000-00</small>
            </span>
            <span className="flex gap-2">
              {(t === 'medico' || t === 'ambos') && <i className={cn(SELLO, tam, 'border-sello-medico text-sello-medico')}>Sello<br />médico</i>}
              {(t === 'clinico' || t === 'ambos') && <i className={cn(SELLO, tam, 'border-sello-clinico text-sello-clinico')}>Sello<br />clínico</i>}
            </span>
          </div>
          <figcaption className="text-center text-2xs text-papel-tenue">Hoja carta a escala</figcaption>
        </figure>
      </div>
    </Tarjeta>
  );
}
