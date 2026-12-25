import { useState } from 'react';
import { CampoArea, Boton, Deslizador, Seleccion, TarjetaFlotante, Campo } from '@/kit';
import { Calendario } from '@/components/ecognia/Calendario';
import { Bloque, Fila } from '../primitivas/Bloque';

/** Piezas nuevas del kit elegidas por Carlos (1-dic-2026): shadcn por dentro, el aspecto del kit por fuera. */
export function Elegidas() {
  const [seguro, setSeguro] = useState<string>();
  const [dolor, setDolor] = useState(4);
  const [dia, setDia] = useState<Date | undefined>(new Date());
  return (
    <>
      <Bloque
        titulo="Texto, área y lista (Texto, Area, Lista)"
        nota="Etiqueta, ayuda y error en una sola pieza. La lista es propia (con teclado), no la del navegador. Se usan desde @/kit."
        nueva={
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Nombre del paciente" placeholder="María Pérez" obligatorio ayuda="Como aparece en la cédula." />
            <Campo etiqueta="Cédula" defaultValue="001-00" error="La cédula está incompleta." />
            <Seleccion
              etiqueta="Seguro"
              valor={seguro}
              onCambiar={setSeguro}
              placeholder="Elige el seguro"
              opciones={[
                { valor: 'privado', etiqueta: 'Privado (sin seguro)' },
                { valor: 'ars-demo', etiqueta: 'ARS Demo' },
                { valor: 'ars-prueba', etiqueta: 'ARS Prueba' },
              ]}
            />
            <CampoArea etiqueta="Motivo de la consulta" placeholder="Describe el motivo…" ayuda="Máximo 500 caracteres." maxLength={500} />
          </div>
        }
      />
      <Bloque
        titulo="Tarjeta al pasar (TarjetaFlotante)"
        nota="Resumen al pasar el mouse o con el foco del teclado, en vidrio con la franja del degradado de la paleta."
        nueva={
          <Fila>
            <TarjetaFlotante disparador={<Boton variante="ghost">María Pérez</Boton>}>
              <p className="m-0 font-bold">María Pérez · 34 años</p>
              <p className="m-0 text-sm text-muted-foreground">Cédula 001-0000000-1 · ARS Demo</p>
              <p className="m-0 mt-1 text-sm text-muted-foreground">Última cita: 12 nov 2026</p>
            </TarjetaFlotante>
          </Fila>
        }
      />
      <Bloque
        titulo="Deslizador"
        nota="Carril «hondo» (cóncavo) como la barra de pestañas, tramo con el degradado de la paleta y perilla que se levanta."
        nueva={<Deslizador etiqueta="Dolor (0 a 10)" valor={dolor} onCambiar={setDolor} max={10} formato={(v) => `${v} / 10`} />}
      />
      <Bloque
        titulo="Calendario"
        nota="En español, el día elegido con el degradado y hoy marcado. Se importa directo de @/components/ecognia/Calendario."
        nueva={<Calendario valor={dia} onCambiar={setDia} />}
      />
    </>
  );
}
