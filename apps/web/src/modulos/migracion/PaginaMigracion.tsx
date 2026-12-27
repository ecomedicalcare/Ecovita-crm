import { useState } from 'react';
import { Aviso } from '@/components/ecognia/Bloques';
import { CabeceraPagina, Cargando, Pagina, Vacio, confirmar, nf, toast, Reintentar } from '@/kit';
import { api } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { Conexion } from '../basedatos/Conexion';
import { Area } from './Area';
import type { EstadoMigracion, ResultadoMapa } from './tipos';

/**
 * Copia final de pacientes desde el CRM viejo (solo superadmin; Carlos, 9 y 10-dic-2026, docs/modulos/limpio.md). Es
 * lo único que se trae: la ficha de cada paciente, sin foto ni empresa. Se usa el día del corte (30-dic-2026) y después
 * esta pantalla se borra. El MySQL viejo solo se lee.
 */
const CLAVE = '/api/migracion';

export function PaginaMigracion() {
  const { datos: d, error, recargar } = useConsulta(CLAVE, () => api<EstadoMigracion>(CLAVE));
  const [ocupado, setOcupado] = useState<string | null>(null);
  const pendientes = d?.esquema.filter((m) => !m.aplicada).length ?? 0;

  const copiar = async (area: string) => {
    // La copia escribe en la ficha de pacientes: se confirma antes (probador-botones BTN-1, 26-dic-2026)
    const titulo = d?.areas.find((a) => a.clave === area)?.titulo ?? area;
    if (!(await confirmar({ title: `¿Copiar ${titulo}?`, text: 'Trae las fichas del sistema anterior a Ecognia. Las que ya están se actualizan.', confirmButtonText: 'Copiar' })).isConfirmed) return;
    setOcupado(area);
    try {
      const r = await api<{ ok: boolean; informe: ResultadoMapa[] }>('/api/migracion/copiar', { method: 'POST', body: JSON.stringify({ area }) });
      const fallo = r.informe.find((x) => x.error)?.error;
      toast(r.ok ? 'ok' : 'warn', `${r.ok ? 'Copia completa' : 'Copia con errores'}: ${nf(r.informe.reduce((t, x) => t + x.escritos, 0))} filas.${fallo ? ` ${fallo}` : ''}`);
    } catch (e) {
      toast('error', (e as Error).message);
    } finally {
      setOcupado(null);
      await recargar();
    }
  };

  if (error && !d) return <Vacio error icono="database" titulo={error} extra={<Reintentar fn={recargar} />} />;
  if (!d) return <Pagina><Cargando n={2} /></Pagina>;
  return (
    <Pagina>
      <CabeceraPagina icono="users" titulo="Copia final de pacientes"
        sub="Trae la ficha de cada paciente del sistema anterior, sin foto ni empresa. Se usa el día del corte; después esta pantalla desaparece." />
      <Conexion d={d} />
      {d.conexion.ok && pendientes > 0 && <Aviso tono="aviso">Hay {pendientes} migración(es) del esquema pendiente(s): aplícalas en Base de datos antes de copiar.</Aviso>}
      {d.conexion.ok && !pendientes && d.areas.map((a) => <Area key={a.clave} a={a} ocupado={ocupado} copiar={() => void copiar(a.clave)} />)}
    </Pagina>
  );
}
