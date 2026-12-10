import { useState } from 'react';
import { Aviso } from '@/components/ecognia/Bloques';
import { Icono, Vacio, nf, toast } from '@/kit';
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
    setOcupado(area);
    try {
      const r = await api<{ ok: boolean; informe: ResultadoMapa[] }>('/api/migracion/copiar', { method: 'POST', body: JSON.stringify({ area }) });
      toast(r.ok ? 'ok' : 'warn', `${r.ok ? 'Copia completa' : 'Copia con errores'}: ${nf(r.informe.reduce((t, x) => t + x.escritos, 0))} filas.`);
    } catch (e) {
      toast('error', (e as Error).message);
    } finally {
      setOcupado(null);
      await recargar();
    }
  };

  if (error && !d) return <Vacio error icono="database" titulo={error} />;
  if (!d) return <div className="ck-page"><div className="eco-esqueleto" aria-busy="true"><i /><i /></div></div>;
  return (
    <div className="ck-page mg-page">
      <header className="ck-header">
        <div>
          <h1 className="ck-title"><span className="ck-title__ico"><Icono n="users" /></span> Copia final de pacientes</h1>
          <p className="ck-sub">Trae la ficha de cada paciente del sistema anterior, sin foto ni empresa. Se usa el día del corte; después esta pantalla desaparece.</p>
        </div>
      </header>
      <Conexion d={d} />
      {d.conexion.ok && pendientes > 0 && <Aviso tono="aviso">Hay {pendientes} migración(es) del esquema pendiente(s): aplícalas en Base de datos antes de copiar.</Aviso>}
      {d.conexion.ok && !pendientes && d.areas.map((a) => <Area key={a.clave} a={a} ocupado={ocupado} copiar={() => void copiar(a.clave)} />)}
    </div>
  );
}
