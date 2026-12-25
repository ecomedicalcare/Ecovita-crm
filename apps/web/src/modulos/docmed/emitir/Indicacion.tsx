import type { TipoDoc } from '@ecovita/shared';
import { Boton, CampoArea, PestanasGoo } from '@/kit';
import { SeccionPanel } from '@/components/ecognia/Bloques';
import { Chip } from '@/components/ecognia/Chips';
import { alternarInstr, alternarLinea, lineasPlantilla, lineasTexto } from './estado';

/**
 * Pestañas por tipo (Estudios, Laboratorio, Referimientos… o Reposo, Dieta, General y los propios): cada pestaña con
 * texto sale como un documento con su PDF. Las fichas de la plantilla agregan o quitan la línea; «Plantilla completa»,
 * «Limpiar» e «Instrucciones de siempre». El número de cada pestaña cuenta sus líneas.
 */
const EJEMPLO: Record<string, string> = { imagen: '- Radiografía de tórax\n- Sonografía abdominal', laboratorio: '- Hemograma completo (BHC)\n- Glicemia en ayunas', interconsulta: 'Referir a Cardiología por…', reposo: '- Reposo en casa por 3 días\n- Evitar cargar peso', dieta: '- Dieta blanda por 3 días\n- Tomar abundante agua' };
interface Props { tipos: TipoDoc[]; actual: string; setActual: (k: string) => void; textos: Record<string, string>; setTexto: (k: string, t: string) => void; instr: string; soloUno?: boolean }

export function Indicacion({ tipos, actual, setActual, textos, setTexto, instr, soloUno }: Props) {
  const t = tipos.find((x) => x.clave === actual) ?? tipos[0]!;
  const txt = textos[t.clave] ?? '';
  const fichas = lineasPlantilla(t.texto), act = lineasTexto(txt), conInstr = !!instr && txt.includes(instr);
  return (
    <div className="grid min-w-0 grid-cols-1 gap-6">
      {!soloUno && tipos.length > 1 && (
        <PestanasGoo className="ck-goo--centro" etiqueta="Tipo de documento" activa={t.clave} onCambiar={setActual}
          pestanas={tipos.map((x) => ({ valor: x.clave, etiqueta: x.label, icono: x.ico, color: x.color, contador: lineasTexto(textos[x.clave] ?? '').length || undefined }))} />
      )}
      <SeccionPanel titulo={t.titulo} icono={t.ico} extra={
        <span className="flex flex-wrap gap-2 pointer-coarse:*:min-h-12">
          {t.texto && <Boton variante="ghost" tamano="sm" icono="file-plus-2" onClick={() => setTexto(t.clave, txt.trim() ? `${txt.trim()}\n${t.texto.trim()}` : t.texto.trim())}>Plantilla completa</Boton>}
          <Boton variante="ghost" tamano="sm" icono="eraser" disabled={!txt} onClick={() => setTexto(t.clave, '')}>Limpiar</Boton>
        </span>}>
        {(fichas.length > 0 || instr) && (
          <div className="scroll-fino flex max-h-56 flex-wrap gap-2 overflow-y-auto p-1" role="group" aria-label="Agregar o quitar de la plantilla">
            {instr && <Chip amplio className="pointer-coarse:min-h-12" icono={conInstr ? 'check' : 'sparkles'} seleccionado={conInstr} title={instr} onClick={() => setTexto(t.clave, alternarInstr(txt, instr))}>Instrucciones de siempre</Chip>}
            {fichas.map((l) => { const on = act.includes(l.toLowerCase()); return (
              <Chip key={l} amplio className="pointer-coarse:min-h-12" icono={on ? 'check' : 'plus'} seleccionado={on} onClick={() => setTexto(t.clave, alternarLinea(txt, l))}>{l}</Chip>); })}
          </div>
        )}
        <CampoArea etiqueta="Texto del documento" rows={7} claseEntrada="min-h-40" value={txt} onChange={(e) => setTexto(t.clave, e.target.value)}
          placeholder={EJEMPLO[t.clave] ?? '- Primera indicación\n- Segunda indicación'}
          ayuda={`${fichas.length ? 'Toca una ficha para agregarla o quitarla, o escribe libremente.' : t.texto ? 'Usa «Plantilla completa» y llena los espacios, o escribe libremente.' : 'Escribe una indicación por línea.'} Las líneas que empiezan con «-» salen como viñetas.`} />
      </SeccionPanel>
    </div>
  );
}
