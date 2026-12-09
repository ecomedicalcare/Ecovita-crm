import { useState } from 'react';
import { Boton } from '@/kit';
import { cn } from '@/lib/utils';

/**
 * Base de la línea gráfica (ronda ui-1, Carlos 9-dic-2026): los tokens de estilos/tokens-linea.css a la vista, para
 * revisar en claro, oscuro y con cada paleta. Las piezas de ui-2 a ui-4 se arman solo con esto.
 */
const RADIOS = [
  { clase: 'rounded-xs', nombre: 'xs · 4 px', uso: 'Marcas chicas' },
  { clase: 'rounded-sm', nombre: 'sm · 8 px', uso: 'Insignias, casillas' },
  { clase: 'rounded-md', nombre: 'md · 10 px', uso: 'Botones, campos' },
  { clase: 'rounded-lg', nombre: 'lg · 14 px', uso: 'Tarjetas, tablas' },
  { clase: 'rounded-xl', nombre: 'xl · 20 px', uso: 'Modales, hojas' },
  { clase: 'rounded-full', nombre: 'full', uso: 'Pastillas, avatares' },
];
const ELEVACION = [
  { clase: 'shadow-elev-1', nombre: 'elev-1', uso: 'Tarjeta en reposo y campo' },
  { clase: 'shadow-elev-2', nombre: 'elev-2', uso: 'Al pasar; menú y selector abiertos' },
  { clase: 'shadow-elev-3', nombre: 'elev-3', uso: 'Modal, hoja lateral, aviso flotante' },
];
const TIEMPOS = [
  { clase: 'duration-rapido', nombre: 'rapido · 120 ms', uso: 'Presión, hover, foco' },
  { clase: 'duration-base', nombre: 'base · 180 ms', uso: 'Pestaña, popover, menú' },
  { clase: 'duration-lento', nombre: 'lento · 280 ms', uso: 'Modal, paso, panel' },
];
const TEXTOS = [
  { clase: 'text-display', nombre: 'display · 30', muestra: 'Nómina de diciembre' },
  { clase: 'text-titulo', nombre: 'titulo · 20', muestra: 'Nuevo empleado' },
  { clase: 'text-seccion', nombre: 'seccion · 15', muestra: 'Puesto y salario' },
  { clase: 'text-cuerpo', nombre: 'cuerpo · 14', muestra: 'Quién trabaja en el centro y en qué puesto.' },
  { clase: 'text-etiqueta', nombre: 'etiqueta · 13', muestra: 'Fecha de ingreso' },
  { clase: 'text-apoyo text-muted-foreground', nombre: 'apoyo · 12.5', muestra: 'Se usa para el tamaño de la empresa.' },
  { clase: 'text-antetitulo uppercase text-muted-foreground', nombre: 'antetitulo · 11', muestra: 'Paso 2 de 4' },
  { clase: 'text-cifra tabular-nums', nombre: 'cifra · 28', muestra: 'RD$ 46,500.00' },
];

const BLOQUE = 'ck-card grid gap-4 p-5';
const REJILLA = 'grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
const NOMBRE = 'text-etiqueta text-foreground';
const USO = 'text-apoyo text-muted-foreground';

export function MuestraBase() {
  const [lleno, setLleno] = useState(false);
  return (
    <div className="ck-apilado pt-4">
      <section className={BLOQUE} aria-labelledby="base-radios">
        <h3 id="base-radios" className="text-seccion">Radios</h3>
        <div className={cn(REJILLA, 'xl:grid-cols-6')}>
          {RADIOS.map((r) => (
            <div key={r.clase} className="grid gap-2">
              <div className={cn('h-16 border border-border bg-superficie-2', r.clase)} />
              <span className={NOMBRE}>{r.nombre}</span>
              <span className={USO}>{r.uso}</span>
            </div>
          ))}
        </div>
      </section>

      <section className={BLOQUE} aria-labelledby="base-elevacion">
        <h3 id="base-elevacion" className="text-seccion">Elevación</h3>
        <div className={REJILLA}>
          {ELEVACION.map((e) => (
            <div key={e.clase} className={cn('grid gap-1 rounded-lg border border-border bg-card p-4', e.clase)}>
              <span className={NOMBRE}>{e.nombre}</span>
              <span className={USO}>{e.uso}</span>
            </div>
          ))}
        </div>
      </section>

      <section className={BLOQUE} aria-labelledby="base-bordes">
        <h3 id="base-bordes" className="text-seccion">Superficies y bordes</h3>
        <div className={REJILLA}>
          <div className="grid gap-1 rounded-md border border-border bg-card p-3">
            <span className={NOMBRE}>border · card</span>
            <span className={USO}>Borde de 1 px de tarjetas y campos</span>
          </div>
          <div className="grid gap-1 rounded-md border border-borde-fuerte bg-card p-3">
            <span className={NOMBRE}>borde-fuerte</span>
            <span className={USO}>Campo al pasar el puntero</span>
          </div>
          <div className="grid gap-1 rounded-md border border-border bg-superficie-2 p-3">
            <span className={NOMBRE}>superficie-2</span>
            <span className={USO}>Cabecera de tabla, pie de modal, fila al pasar</span>
          </div>
        </div>
      </section>

      <section className={BLOQUE} aria-labelledby="base-tiempos">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 id="base-tiempos" className="text-seccion">Tiempos</h3>
          <Boton variante="ghost" icono={lleno ? 'rotate-ccw' : 'play'} onClick={() => setLleno((v) => !v)}>
            {lleno ? 'Volver' : 'Probar'}
          </Boton>
        </div>
        <div className="grid gap-3">
          {TIEMPOS.map((t) => (
            <div key={t.clase} className="grid gap-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className={NOMBRE}>{t.nombre}</span>
                <span className={USO}>{t.uso}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-superficie-2">
                <div
                  className={cn(
                    'h-full origin-left rounded-full bg-degradado ease-suave animable:transition-transform',
                    t.clase,
                    lleno ? 'scale-x-100' : 'scale-x-0',
                  )}
                />
              </div>
            </div>
          ))}
        </div>
        <span className={USO}>Con movimiento reducido (sistema o Personalizar) el cambio es instantáneo.</span>
      </section>

      <section className={BLOQUE} aria-labelledby="base-texto">
        <h3 id="base-texto" className="text-seccion">Estilos de texto</h3>
        <div className="grid gap-3">
          {TEXTOS.map((t) => (
            <div key={t.nombre} className="grid gap-x-6 gap-y-1 border-b border-border pb-3 sm:grid-cols-tecla-texto sm:items-baseline">
              <span className={cn(USO, 'sm:w-32')}>{t.nombre}</span>
              <span className={cn('min-w-0 break-words text-foreground', t.clase)}>{t.muestra}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
