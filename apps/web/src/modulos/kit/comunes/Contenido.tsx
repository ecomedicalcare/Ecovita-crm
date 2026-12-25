import { Boton } from '@/kit';
import { Aviso, Dato, NotaCampo, Pares, SeccionPanel } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import { TarjetaTono } from '@/components/ecognia/TarjetaTono';
import { Bloque, Fila } from '../primitivas/Bloque';

/** Dato, Aviso, NotaCampo, SeccionPanel, Pares y TarjetaTono. */
export function Contenido() {
  return (
    <>
      <Bloque
        origen="components/ecognia"
        titulo="Dato"
        nota="Indicador o cifra: caja de ícono gris, etiqueta en versalitas y valor tabular. Reemplaza las 3 recetas de indicadores."
        nueva={
          <div className="grid gap-2 sm:grid-cols-2">
            <Dato icono="calendar" etiqueta="Citas hoy" valor="18" nota="4 por confirmar" />
            <Dato icono="wallet" etiqueta="Facturado" valor="RD$ 42,500.00" cambio={12} />
            <Dato icono="user-x" etiqueta="Inasistencia del mes" valor="6 %" cambio={-3} />
            <Dato
              icono="trending-up"
              etiqueta="Total cobrado"
              valor="RD$ 128,900.00"
              grande
              className="sm:col-span-2"
            />
          </div>
        }
      />
      <Bloque
        origen="components/ecognia"
        titulo="Aviso y nota de campo"
        nota="Tinte suave del tono, ícono del tono y letra neutra. La nota de campo va debajo de un campo (ayuda o error)."
        nueva={
          <>
            <Aviso tono="info" titulo="Recordatorios activos">
              Se envían a las 7:00 a. m. del día anterior.
            </Aviso>
            <Aviso tono="ok">Turno de caja abierto con RD$ 2,000.00.</Aviso>
            <Aviso tono="aviso" titulo="3 citas sin confirmar" accion={<Boton tamano="sm">Ver</Boton>}>
              Mañana entre 8 y 11 a. m.
            </Aviso>
            <Aviso tono="peligro" titulo="No se pudo cobrar">
              El turno de caja está cerrado.
            </Aviso>
            <NotaCampo>Formato 809-555-0000.</NotaCampo>
            <NotaCampo tono="peligro">La cédula ya está registrada.</NotaCampo>
            <NotaCampo tono="ok">Disponible.</NotaCampo>
          </>
        }
      />
      <Bloque
        origen="components/ecognia"
        titulo="Sección de panel y pares"
        nota="Sección de drawer o modal con título, ícono y acción, separadas por una línea. Pares: clave a la izquierda y valor tabular a la derecha."
        nueva={
          <div className="grid gap-4 rounded-2xl border border-border bg-card p-4">
            <SeccionPanel titulo="Cobro" icono="wallet" extra={<Insignia tono="aviso">Por cobrar</Insignia>}>
              <Pares
                items={[
                  { clave: 'Consulta general', valor: 'RD$ 2,500.00' },
                  { clave: 'Descuento', valor: '− RD$ 250.00' },
                  { clave: 'Total', valor: 'RD$ 2,250.00', fuerte: true },
                ]}
              />
            </SeccionPanel>
            <SeccionPanel
              titulo="Paciente"
              icono="user"
              extra={
                <Boton tamano="sm" icono="pencil">
                  Editar
                </Boton>
              }
            >
              <Pares
                items={[
                  { clave: 'Teléfono', valor: '809-555-1000' },
                  { clave: 'Seguro', valor: 'Ninguno' },
                ]}
              />
            </SeccionPanel>
          </div>
        }
      />
      <Bloque
        origen="components/ecognia"
        titulo="Tarjeta con franja de color"
        nota="La cita y todo lo que lleva el color de su estado, médico o serie: una pieza con 4 densidades. Reemplaza las 5 variantes de la cita."
        nueva={
          <>
            <Fila>
              <TarjetaTono densidad="chip" color="var(--ck-info)" titulo="Ana Prueba" meta="8:00" onClick={() => {}} />
              <TarjetaTono
                densidad="chip"
                color="var(--ck-warn)"
                titulo="Luis Ficticio"
                meta="9:30"
                onClick={() => {}}
              />
            </Fila>
            <TarjetaTono
              densidad="fila"
              color="var(--ck-ok)"
              titulo="Ana Prueba Uno"
              meta="8:00 a. m."
              extra={<Insignia tono="ok">Cobrada</Insignia>}
              onClick={() => {}}
            />
            <TarjetaTono
              densidad="tarjeta"
              color="var(--ck-warn)"
              titulo="Luis Ficticio Dos"
              meta="Miércoles 2 dic · 9:30 a. m. · 30 min"
              onClick={() => {}}
            >
              Consulta general · RD$ 2,500.00
            </TarjetaTono>
            <div className="w-56">
              <TarjetaTono
                densidad="bloque"
                color="var(--color-festivo)"
                titulo="11:00 a. m. — Marta Demo"
                onClick={() => {}}
              >
                Sonografía · RD$ 3,800.00
              </TarjetaTono>
            </div>
          </>
        }
      />
    </>
  );
}
