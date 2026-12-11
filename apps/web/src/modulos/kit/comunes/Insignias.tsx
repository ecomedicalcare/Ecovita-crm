import { BotonMas, CajaIcono, Contador, Insignia } from '@/components/ecognia/Insignias';
import { Bloque, Fila } from '../primitivas/Bloque';

/** Insignia, Contador, CajaIcono y BotonMas con todos sus tonos. */
export function Insignias() {
  return (
    <>
      <Bloque
        origen="components/ecognia"
        titulo="Insignia"
        nota="Pastilla de estado, origen o etiqueta. Punto o ícono de color y letra neutra. Reemplaza las 5 recetas de la Agenda y .ck-tag."
        nueva={
          <>
            <Fila>
              <Insignia>Neutro</Insignia>
              <Insignia tono="ok">Cobrada</Insignia>
              <Insignia tono="aviso">Por cobrar</Insignia>
              <Insignia tono="peligro">Cancelada</Insignia>
              <Insignia tono="info">Confirmada</Insignia>
            </Fila>
            <Fila>
              <Insignia color="var(--ck-warn)">Pendiente (color del estado)</Insignia>
              <Insignia color="var(--color-web)" icono="globe">
                Página web
              </Insignia>
              <Insignia tono="ok" icono="circle-check">
                Con ícono
              </Insignia>
              <Insignia punto={false}>Sin punto</Insignia>
            </Fila>
          </>
        }
      />
      <Bloque
        origen="components/ecognia"
        titulo="Contador, caja de ícono y «+N»"
        nota="Contador neutro, de alerta o de lo elegido. Caja de ícono gris o semántica en 3 tamaños. «+N» para lo que no cabe."
        nueva={
          <>
            <Fila>
              <Contador>3</Contador>
              <Contador tono="peligro">12</Contador>
              <Contador tono="acento">99+</Contador>
            </Fila>
            <Fila>
              <CajaIcono icono="calendar" tamano="sm" />
              <CajaIcono icono="calendar" />
              <CajaIcono icono="calendar" tamano="lg" />
              <CajaIcono icono="circle-check" tono="ok" />
              <CajaIcono icono="triangle-alert" tono="aviso" />
              <CajaIcono icono="circle-alert" tono="peligro" />
              <CajaIcono icono="info" tono="info" />
            </Fila>
            <Fila>
              <BotonMas n={4} que="citas" />
              <BotonMas n={12} que="tareas" />
              <BotonMas n={2} disabled />
            </Fila>
          </>
        }
      />
    </>
  );
}
