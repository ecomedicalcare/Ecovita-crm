import { useState } from 'react';
import { CampoNumero, Estados, type OpcionEstado } from '@/kit';
import { Bloque } from '../primitivas/Bloque';

const SI_NIEGA: readonly OpcionEstado<'si' | 'no'>[] = [
  { valor: 'si', etiqueta: 'Sí', icono: 'check', tono: 'aviso' },
  { valor: 'no', etiqueta: 'Niega', icono: 'x' },
];

/** Piezas que nacieron en el formulario de Evaluación médica: marcar un renglón y escribir una cifra con su unidad. */
export function Clinicos() {
  const [estado, setEstado] = useState<'si' | 'no' | ''>('si');
  const [peso, setPeso] = useState('');
  return (
    <>
      <Bloque
        origen="components/ecognia/Estados"
        titulo="Estado de un renglón"
        nota="Dos o tres botones con su tono. Un segundo toque lo deja sin dato; para elegir siempre una opción usa Alternar."
        nueva={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium">Hipertensión arterial</span>
            <Estados etiqueta="Hipertensión arterial" opciones={SI_NIEGA} valor={estado} onCambiar={setEstado} />
          </div>
        }
      />
      <Bloque
        origen="components/ecognia/CampoNumero"
        titulo="Cifra con unidad"
        nota="La unidad va dentro del campo y, al salir, avisa si el número queda fuera del rango (20 a 300 en este ejemplo)."
        nueva={
          <CampoNumero etiqueta="Peso" unidad="kg" min={20} max={300} decimales placeholder="Ej. 70" valor={peso} onCambiar={setPeso} />
        }
      />
    </>
  );
}
