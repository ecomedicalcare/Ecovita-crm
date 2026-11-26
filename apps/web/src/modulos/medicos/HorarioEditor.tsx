import type { Horario } from '@ecovita/shared';
import { DIAS_SEMANA } from '@ecovita/shared';
import { BotonIcono, Interruptor } from '@/kit';
import '@/kit/estilos/modulos/medicos.css';

/**
 * Editor del horario de atención (md-hform). Mejora sobre el CRM: cada día admite hasta 3 bloques (p. ej. mañana y tarde)
 * y avisa si se cruzan; el servidor lo vuelve a validar.
 */
export const cruces = (hs: Horario[]) =>
  Object.keys(DIAS_SEMANA).some((d) => {
    const l = hs.filter((h) => h.dia === Number(d)).sort((a, b) => a.inicio.localeCompare(b.inicio));
    return l.some((h, i) => h.fin <= h.inicio || (i > 0 && h.inicio < l[i - 1]!.fin));
  });

export function HorarioEditor({ valor, onCambiar }: { valor: Horario[]; onCambiar: (h: Horario[]) => void }) {
  const set = (dia: number, bloques: Horario[]) => onCambiar([...valor.filter((h) => h.dia !== dia), ...bloques].sort((a, b) => a.dia - b.dia || a.inicio.localeCompare(b.inicio)));
  return (
    <div className="md-hform">
      {Object.entries(DIAS_SEMANA).map(([d, nombre]) => {
        const dia = Number(d);
        const bloques = valor.filter((h) => h.dia === dia);
        const on = bloques.length > 0;
        const malos = bloques.some((h, i) => h.fin <= h.inicio || (i > 0 && h.inicio < bloques[i - 1]!.fin));
        return (
          <div key={d} className={`md-hrow${on ? ' is-on' : ''}${malos ? ' is-mal' : ''}`}>
            <Interruptor etiqueta={nombre} checked={on} onChange={(e) => set(dia, e.target.checked ? [{ dia, inicio: '08:00', fin: '17:00' }] : [])} />
            <div className="md-hrow__bloques">
              {bloques.map((b, i) => (
                <div key={i} className="md-hrow__t">
                  <input type="time" className="ck-input" value={b.inicio} aria-label={`${nombre}: desde`} onChange={(e) => set(dia, bloques.map((x, j) => (j === i ? { ...x, inicio: e.target.value } : x)))} />
                  <span>a</span>
                  <input type="time" className="ck-input" value={b.fin} aria-label={`${nombre}: hasta`} onChange={(e) => set(dia, bloques.map((x, j) => (j === i ? { ...x, fin: e.target.value } : x)))} />
                  {bloques.length > 1 && <BotonIcono icono="x" etiqueta="Quitar este bloque" onClick={() => set(dia, bloques.filter((_, j) => j !== i))} />}
                </div>
              ))}
              {on && bloques.length < 3 && (
                <button type="button" className="md-hrow__mas" onClick={() => set(dia, [...bloques, { dia, inicio: bloques[bloques.length - 1]!.fin, fin: '18:00' }])}>+ Otro bloque</button>
              )}
              {malos && <small className="md-hrow__err">Revisa las horas: se cruzan o terminan antes de empezar.</small>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
