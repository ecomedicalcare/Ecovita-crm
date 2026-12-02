import { AVISO } from './clasesPaneles';
import { useAuth } from '@/auth/AuthContext';
import { BotonEnlace, Icono } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { claveFaltantes, faltantes } from '../inventario/api';
import '@/kit/estilos/modulos/agenda.css';

/**
 * Aviso de insumos para los estudios del día (inventario-4 · M3): si lo que piden las citas aún no completadas pasa de lo
 * que hay en el inventario, se avisa arriba de la Agenda con los artículos que faltan. Solo lo ve quien puede ver el
 * Inventario; si alcanza todo, no aparece.
 */
export function AvisoInsumos({ fecha }: { fecha: string }) {
  const { puede } = useAuth(), ok = puede('puede_ver_inventario');
  const k = claveFaltantes(fecha), { datos } = useConsulta(ok ? k : '', () => faltantes(k), { activa: ok, mantener: true, cadaMs: 120_000 });
  if (!ok || !datos?.length) return null;
  const n = (x: number) => x.toLocaleString('es-DO', { maximumFractionDigits: 2 });
  return (
    <div className={AVISO.raiz} role="status">
      <span className={AVISO.icono}><Icono n="package-x" /></span>
      <div className={AVISO.texto}><b>Faltan insumos para los estudios de este día</b>
        <span>{datos.slice(0, 4).map((d) => `${d.nombre}: se necesitan ${n(d.requerido)}, hay ${n(d.hay)} ${d.unidad}`).join(' · ')}{datos.length > 4 ? ` · y ${datos.length - 4} más` : ''}</span></div>
      <BotonEnlace href="/inventario?vista=reponer" variante="ghost" tamano="sm" icono="warehouse">Ver inventario</BotonEnlace>
    </div>
  );
}
