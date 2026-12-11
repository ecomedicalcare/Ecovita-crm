import { useState } from 'react';
import { Boton } from '@/kit';
import { Actualizado } from '@/components/ecognia/Actualizado';
import { Vacio } from '@/components/ecognia/Vacio';
import { Bloque } from '../primitivas/Bloque';

/** ui-3 D4 y D5: el estado vacío con sus tres casos y «Actualizado hace…» con su botón de refrescar. */
export function Estados() {
  const [en, setEn] = useState(() => Date.now() - 95_000);
  const [ocupado, setOcupado] = useState(false);
  const refrescar = () => {
    setOcupado(true);
    window.setTimeout(() => (setEn(Date.now()), setOcupado(false)), 900);
  };
  return (
    <>
      <Bloque
        origen="components/ecognia"
        titulo="Vacío"
        nota="Tres casos: sin datos (con la acción de crear), sin resultados (con «Limpiar filtros») y error (con «Reintentar»)."
        nueva={
          <div className="grid gap-4 md:grid-cols-3">
            <Vacio
              icono="users"
              titulo="Aún no hay pacientes"
              detalle="Agrega el primero para empezar."
              accion={
                <Boton variante="primary" icono="plus">
                  Agregar paciente
                </Boton>
              }
            />
            <Vacio
              caso="sinResultados"
              titulo="Ninguno con esos filtros"
              detalle="Prueba con otra fecha o estado."
              onLimpiar={() => undefined}
            />
            <Vacio
              caso="error"
              titulo="No se pudo cargar la lista"
              detalle="Revisa tu conexión."
              onReintentar={() => undefined}
            />
          </div>
        }
        vieja={
          <div className="ck-empty">
            <div className="ck-empty__ico">
              <span aria-hidden>∅</span>
            </div>
            <div className="ck-empty__t">Aún no hay pacientes</div>
            <div className="ck-empty__s">Agrega el primero para empezar.</div>
          </div>
        }
      />
      <Bloque
        origen="components/ecognia"
        titulo="Actualizado hace…"
        nota="Va a la derecha de la cabecera de cada módulo. Los datos también se refrescan solos al volver a la pestaña."
        nueva={<Actualizado en={en} actualizando={ocupado} onRefrescar={refrescar} />}
      />
    </>
  );
}
