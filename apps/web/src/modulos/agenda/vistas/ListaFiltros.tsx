import { cn } from '@/lib/utils';
import { FILTROS } from './clasesLista';
import { useState } from 'react';
import type { CitaAgenda } from '@ecovita/shared';
import { Boton } from '@/kit';
import { Lista } from '@/components/ecognia/Campos';
import { CampoFecha } from '@/components/ecognia/CamposTiempo';
import { Chip } from '@/components/ecognia/Chips';
import { ESTADOS_LISTA, FILTRO_LISTA_VACIO, cuantosFiltros, opcionesLista, type FiltroLista } from './listaFiltro';
import { vis } from '../util';
import '@/kit/estilos/modulos/agenda.css';

/**
 * La barra de la vista Lista: fechas rápidas (Hoy, 7 días, Este mes) o el rango, los estados con su conteo (varios a la
 * vez), pago, método de pago, origen, estudio y médico, las fichas de lo aplicado con su ✕, «Limpiar» e «Imprimir».
 * Orden (pedido de Carlos, 20-nov-2026: «muy apilado»): 1) fechas, conteo y acciones; 2) estados; los 5 selectores van en
 * «Más filtros» (plegado; se abre solo si alguno está aplicado), con su etiqueta visible, como en Evaluación médica.
 */
interface Props {
  citas: CitaAgenda[];
  f: FiltroLista;
  poner: (c: Partial<FiltroLista>) => void;
  hoy: string;
  desde: string;
  hasta: string;
  rango: (d: string, h: string) => void;
  imprimir: () => void;
  n: number;
}
const sumar = (f: string, d: number) => {
  const x = new Date(`${f}T12:00:00Z`);
  x.setUTCDate(x.getUTCDate() + d);
  return x.toISOString().slice(0, 10);
};

export function ListaFiltros({ citas, f, poner, hoy, desde, hasta, rango, imprimir, n }: Props) {
  const o = opcionesLista(citas),
    activos = cuantosFiltros(f);
  const nSel = [f.pago, f.metodo, f.origen, f.estudio, f.medico].filter(Boolean).length;
  const [mas, setMas] = useState(nSel > 0);
  const finMes = `${hoy.slice(0, 7)}-${String(new Date(Date.UTC(+hoy.slice(0, 4), +hoy.slice(5, 7), 0)).getUTCDate()).padStart(2, '0')}`;
  const rapidos: [string, string, string][] = [
    ['Hoy', hoy, hoy],
    ['7 días', hoy, sumar(hoy, 6)],
    ['Este mes', `${hoy.slice(0, 7)}-01`, finMes],
  ];
  const fichas: [string, () => void][] = [
    ...f.estados.map((s): [string, () => void] => [
      ESTADOS_LISTA.find(([k]) => k === s)?.[1] ?? s,
      () => poner({ estados: f.estados.filter((x) => x !== s) }),
    ]),
    ...(f.pago
      ? [[f.pago === 'cobradas' ? 'Cobradas' : 'Por cobrar', () => poner({ pago: '' })] as [string, () => void]]
      : []),
    ...(f.metodo ? [[f.metodo, () => poner({ metodo: '' })] as [string, () => void]] : []),
    ...(f.origen
      ? [[f.origen === 'web' ? 'Web' : 'Personal', () => poner({ origen: '' })] as [string, () => void]]
      : []),
    ...(f.estudio ? [[f.estudio, () => poner({ estudio: '' })] as [string, () => void]] : []),
    ...(f.medico
      ? [
          [o.medicos.find(([id]) => id === f.medico)?.[1] ?? 'Médico', () => poner({ medico: 0 })] as [
            string,
            () => void,
          ],
        ]
      : []),
  ];
  // Radix no acepta un valor vacío en sus listas: «_» es «todos»
  const sel = (etq: string, v: string | number, fn: (v: string) => void, ops: [string, string][]) => (
    <Lista
      etiqueta={etq}
      opciones={ops.map(([k, t]) => ({ valor: k || '_', etiqueta: t }))}
      valor={String(v || '_')}
      onCambiar={(x) => fn(x === '_' ? '' : x)}
    />
  );
  return (
    <div className={cn(FILTROS.raiz, 'ck-apilado')}>
      <div className={FILTROS.fila}>
        <div className={FILTROS.rapidos} role="group" aria-label="Fechas rápidas">
          {rapidos.map(([t, d, h]) => (
            <Chip key={t} seleccionado={desde === d && hasta === h} onClick={() => rango(d, h)}>
              {t}
            </Chip>
          ))}
        </div>
        <div
          className="flex min-w-0 items-center gap-1.5 max-sm:basis-full max-sm:flex-col max-sm:items-stretch"
          role="group"
          aria-label="Rango de fechas"
        >
          <CampoFecha
            className="w-40 max-sm:w-full"
            aria-label="Desde"
            valor={desde}
            onCambiar={(v) => v && rango(v, hasta < v ? v : hasta)}
          />
          <span aria-hidden="true" className="text-muted-foreground max-sm:hidden">
            —
          </span>
          <CampoFecha
            className="w-40 max-sm:w-full"
            aria-label="Hasta"
            min={desde}
            valor={hasta}
            onCambiar={(v) => v && rango(desde, v)}
          />
        </div>
        <span className={FILTROS.derecha}>
          <span className="text-xs text-muted-foreground">
            {n} de {citas.length} cita{citas.length === 1 ? '' : 's'}
          </span>
          <Chip
            icono="sliders-horizontal"
            seleccionado={mas || nSel > 0}
            contador={nSel || undefined}
            aria-expanded={mas}
            aria-controls="agLfMas"
            onClick={() => setMas((v) => !v)}
          >
            Más filtros
          </Chip>
          <Boton variante="ghost" tamano="sm" icono="printer" disabled={!n} onClick={imprimir}>
            Imprimir lista
          </Boton>
        </span>
      </div>
      <div className={FILTROS.estados} role="group" aria-label="Estados">
        {ESTADOS_LISTA.map(([k, t]) => {
          const on = f.estados.includes(k);
          return (
            <Chip
              key={k}
              seleccionado={on}
              contador={citas.filter((x) => vis(x) === k).length}
              onClick={() => poner({ estados: on ? f.estados.filter((x) => x !== k) : [...f.estados, k] })}
            >
              {t}
            </Chip>
          );
        })}
      </div>
      <div id="agLfMas" className={FILTROS.mas} hidden={!mas}>
        {sel('Pago', f.pago, (v) => poner({ pago: v as FiltroLista['pago'] }), [
          ['', 'Cobradas y pendientes'],
          ['cobradas', 'Cobradas'],
          ['porcobrar', 'Por cobrar'],
        ])}
        {sel('Método de pago', f.metodo, (v) => poner({ metodo: v }), [
          ['', 'Todos los métodos'],
          ...o.metodos.map((m): [string, string] => [m, m]),
        ])}
        {sel('Origen', f.origen, (v) => poner({ origen: v as FiltroLista['origen'] }), [
          ['', 'Web y personal'],
          ['web', 'Web (página)'],
          ['admin', 'Personal (Ecognia)'],
        ])}
        {sel('Estudio', f.estudio, (v) => poner({ estudio: v }), [
          ['', 'Todos los estudios'],
          ...o.estudios.map((x): [string, string] => [x, x]),
        ])}
        {sel('Médico', f.medico, (v) => poner({ medico: Number(v) || 0 }), [
          ['', 'Todos los médicos'],
          ...o.medicos.map(([id, nm]): [string, string] => [String(id), nm]),
        ])}
      </div>
      {activos > 0 && (
        <div className={FILTROS.fichas} aria-label="Filtros aplicados">
          {fichas.map(([t, quitar]) => (
            <Chip key={t} onQuitar={quitar}>
              {t}
            </Chip>
          ))}
          <Boton variante="ghost" tamano="sm" icono="filter-x" onClick={() => poner(FILTRO_LISTA_VACIO)}>
            Limpiar
          </Boton>
        </div>
      )}
    </div>
  );
}
