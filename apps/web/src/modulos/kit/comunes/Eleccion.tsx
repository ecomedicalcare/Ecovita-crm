import { useState } from 'react';
import { Boton } from '@/kit';
import { Casilla, Chip, GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { Bloque, Fila } from '../primitivas/Bloque';

const HORAS = ['8:00 a. m.', '8:30 a. m.', '9:00 a. m.', '9:30 a. m.', '10:00 a. m.', '10:30 a. m.'];
const PAGOS = [
  { v: 'efectivo', t: 'Efectivo', i: 'banknote' },
  { v: 'tarjeta', t: 'Tarjeta', i: 'credit-card' },
  { v: 'transferencia', t: 'Transferencia', i: 'landmark' },
];

/** Chip, Opcion en GrupoOpciones, Casilla y Boton presionado u ocupado. */
export function Eleccion() {
  const [leyenda, setLeyenda] = useState<string[]>(['Confirmada']);
  const [fichas, setFichas] = useState(['Dr. Pérez', 'Esta semana', 'Por cobrar']);
  const [hora, setHora] = useState('9:00 a. m.');
  const [pago, setPago] = useState(['efectivo']);
  const [abierto, setAbierto] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const alterna = (l: string[], v: string) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);
  return (
    <>
      <Bloque
        origen="components/ecognia"
        titulo="Chip"
        nota="Filtro o leyenda que se enciende (borde del acento y fondo gris) y ficha de filtro que se quita. Reemplaza .ck-chip y los chips propios."
        nueva={
          <>
            <Fila>
              {[
                ['Confirmada', 'var(--ck-info)', 4],
                ['Pendiente', 'var(--ck-warn)', 7],
                ['Cobrada', 'var(--ck-ok)', 2],
              ].map(([t, c, n]) => (
                <Chip
                  key={t as string}
                  color={c as string}
                  contador={n as number}
                  seleccionado={leyenda.includes(t as string)}
                  onClick={() => setLeyenda(alterna(leyenda, t as string))}
                >
                  {t}
                </Chip>
              ))}
              <Chip icono="filter" disabled>
                Deshabilitado
              </Chip>
            </Fila>
            <Fila>
              {fichas.map((f) => (
                <Chip key={f} onQuitar={() => setFichas(fichas.filter((x) => x !== f))}>
                  {f}
                </Chip>
              ))}
              {fichas.length === 0 && (
                <Boton tamano="sm" onClick={() => setFichas(['Dr. Pérez', 'Esta semana', 'Por cobrar'])}>
                  Volver a poner
                </Boton>
              )}
            </Fila>
          </>
        }
      />
      <Bloque
        origen="components/ecognia"
        titulo="Opción en grupo"
        nota="Opción elegible en rejilla: una (radio) o varias (casillas). Una sola receta de «seleccionado». Reemplaza los 4 aspectos de la Agenda."
        nueva={
          <>
            <GrupoOpciones etiqueta="Hora">
              {HORAS.map((h, i) => (
                <Opcion
                  key={h}
                  seleccionado={hora === h}
                  disabled={i === 1}
                  detalle={i === 1 ? 'Ocupada' : undefined}
                  onClick={() => setHora(h)}
                >
                  {h}
                </Opcion>
              ))}
            </GrupoOpciones>
            <GrupoOpciones etiqueta="Métodos de pago" multiple>
              {PAGOS.map((p) => (
                <Opcion
                  key={p.v}
                  multiple
                  icono={p.i}
                  seleccionado={pago.includes(p.v)}
                  onClick={() => setPago(alterna(pago, p.v))}
                >
                  {p.t}
                </Opcion>
              ))}
            </GrupoOpciones>
          </>
        }
      />
      <Bloque
        origen="components/ecognia"
        titulo="Casilla y botón presionado u ocupado"
        nota="Casilla: el Checkbox de shadcn con etiqueta y ayuda. Botón presionado: gris hundido (Resumen, Filtros). Ocupado: con spinner."
        nueva={
          <>
            <Casilla etiqueta="Enviar recordatorio por WhatsApp" ayuda="Un día antes de la cita." defaultChecked />
            <Casilla etiqueta="Deshabilitada" disabled />
            <Casilla etiqueta="Con error" aria-invalid />
            <Fila>
              <Boton icono="sparkles" presionado={abierto} onClick={() => setAbierto(!abierto)}>
                Resumen
              </Boton>
              <Boton
                variante="primary"
                icono="save"
                ocupado={ocupado}
                onClick={() => {
                  setOcupado(true);
                  setTimeout(() => setOcupado(false), 1500);
                }}
              >
                {ocupado ? 'Guardando…' : 'Guardar'}
              </Boton>
              <Boton disabled>Deshabilitado</Boton>
            </Fila>
          </>
        }
      />
    </>
  );
}
