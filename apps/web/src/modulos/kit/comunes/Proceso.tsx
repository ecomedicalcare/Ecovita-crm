import { useState } from 'react';
import { Boton } from '@/kit';
import { Pasos } from '@/components/ecognia/Pasos';
import { Bloque } from '../primitivas/Bloque';

/** ui-4 D3: la única pieza de pasos del CRM en sus tres usos (Reservar, flujo de PACS y lista de Certificación). */
const RESERVA = ['Servicio', 'Día y hora', 'Tus datos', 'Confirmar'];

export function Proceso() {
  const [paso, setPaso] = useState(2);
  const [abierto, setAbierto] = useState(1);
  return (
    <>
      <Bloque
        origen="components/ecognia/Pasos"
        ancho
        titulo="Pasos"
        nota="Paso N de M, una barra por paso y su nombre; los hechos se vuelven a abrir. En el celular solo quedan las barras, salvo que el paso lleve nota o acción."
        nueva={
          <div className="grid gap-6">
            <Pasos pasos={RESERVA} actual={paso} abrir={setPaso} etiqueta="Reserva de ejemplo" />
            <Pasos
              etiqueta="Flujo de ejemplo"
              rotulo="Estado: Completado"
              actual={2}
              pasos={[
                { t: 'Solicitado', nota: '10 dic. 9:00 a. m.' },
                { t: 'En proceso' },
                { t: 'Completado', nota: '11 dic. 2:15 p. m.' },
                {
                  t: 'Informado',
                  accion: (
                    <Boton tamano="sm" variante="ghost" icono="arrow-right">
                      Marcar
                    </Boton>
                  ),
                },
                {
                  t: 'Entregado',
                  accion: (
                    <Boton tamano="sm" variante="ghost" icono="arrow-right">
                      Marcar
                    </Boton>
                  ),
                },
              ]}
            />
            <div className="max-w-xs">
              <Pasos
                vertical
                libre
                rotulo="Progreso"
                progreso={40}
                etiqueta="Lista de ejemplo"
                actual={abierto}
                abrir={setAbierto}
                pasos={[
                  { t: 'Datos de la clínica', estado: 'hecho' },
                  { t: 'Firma digital', estado: 'curso' },
                  { t: 'Prueba con la DGII' },
                  { t: 'Puesta en marcha' },
                ]}
              />
            </div>
          </div>
        }
      />
    </>
  );
}
