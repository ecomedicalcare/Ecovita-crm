import { useEffect, useState } from 'react';
import { Campo } from '@/components/ecognia/Campos';

/**
 * pl-pacs1: campo numérico con rango que deja escribir. Mientras se escribe solo pasa el valor si ya está dentro del
 * rango (así «150» no salta a 70 en el «1»); al salir del campo se acota y, si quedó vacío, vuelve a `vacio`.
 */
type Props = {
  etiqueta: string; valor: number | undefined; onValor: (v: number | undefined) => void;
  min: number; max: number; step: number; entero?: boolean; vacio?: number;
};

export function CampoNumero({ etiqueta, valor, onValor, min, max, step, entero, vacio }: Props) {
  const [txt, setTxt] = useState(valor == null ? '' : String(valor));
  // Solo se copia el valor de afuera cuando cambia por otra vía (otra pieza, «Quitar el estilo»), no al escribir
  useEffect(() => { setTxt((t) => (t !== '' && Number(t.replace(',', '.')) === valor ? t : valor == null ? '' : String(valor))); }, [valor]);
  const leer = (t: string) => Number(t.replace(',', '.'));
  return (
    <Campo etiqueta={etiqueta} type="text" inputMode={entero ? 'numeric' : 'decimal'} value={txt}
      onChange={(x) => {
        const t = x.target.value; setTxt(t);
        const n = leer(t);
        if (t !== '' && Number.isFinite(n) && n >= min && n <= max) onValor(entero ? Math.round(n) : n);
      }}
      onBlur={() => {
        const n = leer(txt);
        if (txt.trim() === '' || !Number.isFinite(n)) { setTxt(vacio == null ? '' : String(vacio)); onValor(vacio); return; }
        const v = Math.min(max, Math.max(min, entero ? Math.round(n) : Math.round(n / step) * step));
        const r = Number(v.toFixed(2));
        setTxt(String(r)); onValor(r);
      }} />
  );
}
