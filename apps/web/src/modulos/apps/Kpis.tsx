import { useNavigate } from 'react-router-dom';
import { Vacio } from '@/components/ecognia/Vacio';
import { KPIS_APPS, type KpiApps, type RespuestaKpisApps } from '@ecovita/shared';
import { Skeleton } from '@/components/ui/skeleton';
import { TarjetaCifra, moneyCorto, nf, plural } from '@/kit';
import type { Cifra } from '@/kit/Cifras';
import { api } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { cn } from '@/lib/utils';

/**
 * Las 8 cifras de la vista aplicaciones (Carlos, 12-dic-2026; plan-modo-aplicaciones.md §2): 4 de ventas como Kontab
 * y 4 de la clínica. La API solo manda las que el usuario puede ver; sin ninguna, la fila no sale. Cada tarjeta abre
 * su módulo. En tablet y escritorio; en el celular manda la barra de abajo.
 */
const CLAVE = '/api/apps/kpis';
const pedir = () => api<RespuestaKpisApps>(CLAVE);
// Tablet en 3 columnas (Carlos, 12-dic-2026); escritorio en 4
const REJILLA = 'grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-4';
const BARRA = 'animate-none animable:animate-pulse bg-foreground/8 dark:bg-foreground/12';

/** Variación contra el mes anterior en %, redondeada; sin mes anterior no hay comparación. */
const variacion = (v: number, p?: number) => (p ? Math.round(((v - p) / p) * 100) : undefined);

function nota(k: KpiApps): string | undefined {
  const n = k.n ?? 0;
  switch (k.clave) {
    case 'ventas_mes':
    case 'utilidad_mes':
      return plural(n, 'factura');
    case 'cobrar_vencido':
      return n ? `${plural(n, 'factura')} pasó su fecha` : 'Nada vencido';
    case 'pagar_vencido':
      return n ? `${plural(n, 'factura')} de proveedor` : 'Nada vencido';
    case 'citas_hoy':
      return k.valor ? `${nf(n)} por atender` : 'Sin citas hoy';
    case 'pacs_por_informar':
      return n ? `${plural(n, 'urgente')}` : undefined;
    default:
      return undefined;
  }
}

export function KpisApps({ className }: { className?: string }) {
  const navegar = useNavigate();
  const { datos, error, recargar } = useConsulta(CLAVE, pedir, { frescoMs: 60_000 });

  if (!datos && error) return <Vacio caso="error" titulo="No se pudieron cargar las cifras" detalle={error} onReintentar={() => void recargar()} />;
  if (!datos)
    return (
      <div className={cn(REJILLA, className)} aria-busy="true" aria-label="Cargando cifras" role="status">
        {Array.from({ length: KPIS_APPS.length }, (_, i) => (
          <Skeleton key={i} className={cn(BARRA, 'h-30 rounded-2xl')} />
        ))}
      </div>
    );
  if (!datos.kpis.length) return null;

  const cifras = datos.kpis.flatMap((k): Cifra[] => {
    const d = KPIS_APPS.find((x) => x.clave === k.clave);
    if (!d) return [];
    const delta = k.clave === 'ventas_mes' ? variacion(k.valor, k.previo) : undefined;
    return [
      {
        icono: d.icono,
        etiqueta: d.etiqueta,
        valor: d.dinero ? moneyCorto(k.valor) : nf(k.valor),
        nota: nota(k),
        titulo: `Abrir ${d.etiqueta}`,
        alerta: (d.malo && k.valor > 0) || (k.clave === 'utilidad_mes' && k.valor < 0),
        cambio:
          delta === undefined
            ? undefined
            : { texto: `${delta > 0 ? '+' : ''}${delta}% vs mes anterior`, tono: delta >= 0 ? 'sube' : 'baja' },
        onClick: () => navegar(d.ruta),
      },
    ];
  });

  return (
    <section className={cn(REJILLA, className)} aria-label="Cifras del día y del mes">
      {cifras.map((c) => (
        <TarjetaCifra key={String(c.etiqueta)} c={c} />
      ))}
    </section>
  );
}
