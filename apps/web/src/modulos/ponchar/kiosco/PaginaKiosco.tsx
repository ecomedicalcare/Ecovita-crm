import { useState } from 'react';
import { Boton, Icono } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import { BLOQUE, TITULO } from '../../nomina/clases';
import { CLAVE_KIOSCO, datosKiosco, estadoKiosco, guardarSede, marcarKiosco, sedeGuardada } from './api';
import { ALTO, Kiosco } from './Kiosco';

/**
 * /kiosco-ponche (pon-2b, D5): el kiosco con la sesión de un usuario que tiene «Kiosco de ponche». La sede se elige una vez
 * y se guarda en esta tableta. Sin sesión, la tablet usa su enlace propio (PaginaTableta, pon-5).
 */
export function PaginaKiosco() {
  const { datos: d, error } = useConsulta(CLAVE_KIOSCO, datosKiosco);
  const [sede, setSede] = useState(sedeGuardada);
  const poner = (id: number | null) => { guardarSede(id); setSede(id); };
  const nombreSede = d?.sedes.find((s) => s.id === sede)?.nombre;
  return (
    <Kiosco d={d} error={error} nombreSede={nombreSede} fuente={{ estado: estadoKiosco, marcar: (m) => marcarKiosco({ ...m, sucursal_id: sede! }) }}
      acciones={nombreSede && <Boton variante="ghost" icono="map-pin" onClick={() => poner(null)}>Cambiar sede</Boton>}
      elegirSede={<section className={cn(BLOQUE, 'gap-6')} aria-label="Sede del kiosco">
        <h2 className={TITULO}><Icono n="map-pin" /> ¿En qué sede está esta tableta?</h2>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {d?.sedes.map((s) => <Boton key={s.id} tamano="lg" variante="soft" className={ALTO} onClick={() => poner(s.id)}>{s.nombre}</Boton>)}
        </div>
      </section>} />
  );
}
