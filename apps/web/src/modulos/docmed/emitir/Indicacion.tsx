import type { TipoDoc } from '@ecovita/shared';
import { Boton, Icono, PestanasGoo } from '@/kit';
import { alternarInstr, alternarLinea, lineasPlantilla, lineasTexto } from './estado';

/**
 * Pestañas por tipo (Estudios, Laboratorio, Referimientos… o Reposo, Dieta, General y los propios): cada pestaña con
 * texto sale como un documento con su PDF. Los chips de la plantilla agregan o quitan la línea; «Plantilla completa»,
 * «Limpiar» e «Instrucciones de siempre» como en el CRM. El número de cada pestaña cuenta sus líneas.
 */
interface Props { tipos: TipoDoc[]; actual: string; setActual: (k: string) => void; textos: Record<string, string>; setTexto: (k: string, t: string) => void; instr: string; soloUno?: boolean }

export function Indicacion({ tipos, actual, setActual, textos, setTexto, instr, soloUno }: Props) {
  const t = tipos.find((x) => x.clave === actual) ?? tipos[0]!;
  const txt = textos[t.clave] ?? '';
  const chips = lineasPlantilla(t.texto), act = lineasTexto(txt), conInstr = !!instr && txt.includes(instr);
  return (
    <section className="dm-ind" style={{ ['--k' as string]: t.color }}>
      {!soloUno && tipos.length > 1 && (
        <PestanasGoo className="dm-ttabs ck-goo--centro" etiqueta="Tipo de documento" activa={t.clave} onCambiar={setActual}
          pestanas={tipos.map((x) => ({ valor: x.clave, etiqueta: x.label, icono: x.ico, color: x.color, contador: lineasTexto(textos[x.clave] ?? '').length || undefined }))} />
      )}
      <div className="dm-ind__cab">
        <span className="dm-sym">{t.simbolo}</span>
        <div className="dm-ind__t"><b>{t.titulo}</b>
          <small>{chips.length ? 'Toca para agregar o quitar; también puedes escribir libremente.' : t.texto ? 'Usa «Plantilla completa» y completa los espacios, o escribe libremente.' : 'Escribe una indicación por línea; las que empiezan con «-» salen como viñetas.'}</small></div>
        <div className="dm-ind__acts">
          {t.texto && <Boton variante="ghost" tamano="sm" icono="file-plus-2" onClick={() => setTexto(t.clave, txt.trim() ? `${txt.trim()}\n${t.texto.trim()}` : t.texto.trim())}>Plantilla completa</Boton>}
          <Boton variante="ghost" tamano="sm" icono="eraser" disabled={!txt} onClick={() => setTexto(t.clave, '')}>Limpiar</Boton>
        </div>
      </div>
      {(chips.length > 0 || instr) && (
        <div className="dm-chips">
          {instr && <button type="button" className={`dm-chip${conInstr ? ' is-on' : ''}`} title={instr} onClick={() => setTexto(t.clave, alternarInstr(txt, instr))}>
            <Icono n={conInstr ? 'check' : 'sparkles'} /> Instrucciones de siempre</button>}
          {chips.map((l) => { const on = act.includes(l.toLowerCase()); return (
            <button key={l} type="button" className={`dm-chip${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => setTexto(t.clave, alternarLinea(txt, l))}><Icono n={on ? 'check' : 'plus'} /> {l}</button>); })}
        </div>
      )}
      <textarea className="ck-textarea dm-texto" rows={7} value={txt} onChange={(e) => setTexto(t.clave, e.target.value)}
        placeholder={'- Hemograma completo (BHC)\n- Glicemia en ayunas\nUna línea por indicación; las que empiezan con «-» salen como viñetas.'} />
      <p className="ck-hint">Cada pestaña con contenido se emite como un documento aparte. <b>Rx</b> = estudios de imagen · <b>Tx</b> = tratamiento.</p>
    </section>
  );
}
