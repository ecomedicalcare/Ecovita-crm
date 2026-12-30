import { NOMBRE_FRECUENCIA_AVISO, type FrecuenciaAviso, type TemaAviso } from '@ecovita/shared';
import { Seleccion } from '@/components/ecognia/Campos';
import { CajaIcono } from '@/components/ecognia/Insignias';
import { Interruptor } from '@/kit';
import { cn } from '@/lib/utils';

/**
 * Una fila por tema de aviso: ícono, nombre, qué trae, la frecuencia y el interruptor. Se usa en Perfil › Avisos y en
 * el editor de perfiles del equipo. En el celular la frecuencia baja debajo del texto (nada cortado desde 240 px).
 */
export function FilaTema({ tema, activo, frecuencia, onActivo, onFrecuencia }: {
  tema: TemaAviso; activo: boolean; frecuencia: FrecuenciaAviso;
  onActivo: (v: boolean) => void; onFrecuencia: (f: FrecuenciaAviso) => void;
}) {
  return (
    <li className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-dashed border-border py-4 last:border-b-0" data-tema={tema.clave}>
      <CajaIcono icono={tema.icono} />
      <div className="grid min-w-0 flex-1 basis-48 gap-1">
        <b className="text-sm text-foreground wrap-anywhere">{tema.titulo}</b>
        <small className="text-xs text-muted-foreground wrap-anywhere">{tema.desc}</small>
      </div>
      <div className={cn('flex min-w-0 items-center gap-4', !activo && 'opacity-60')}>
        <Seleccion aria-label={`Frecuencia de ${tema.titulo}`} className="w-44 max-w-full" valor={frecuencia} deshabilitada={!activo}
          onCambiar={(v) => onFrecuencia(v as FrecuenciaAviso)} opciones={tema.frecuencias.map((f) => ({ valor: f, etiqueta: NOMBRE_FRECUENCIA_AVISO[f] }))} />
        <Interruptor checked={activo} onChange={(e) => onActivo(e.target.checked)} aria-label={`Recibir ${tema.titulo}`} />
      </div>
    </li>
  );
}
