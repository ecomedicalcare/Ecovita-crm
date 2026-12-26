import { NOMBRE_PUBLICO, PUBLICOS_GLOBO, type AjustesSaludo, type PublicoGlobo } from '@ecovita/shared';
import { Interruptor, Seleccion } from '@/kit';
import { Casilla, GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { Card } from '@/components/ui/card';

const DIAS = [[1, 'Lunes'], [2, 'Martes'], [3, 'Miércoles'], [4, 'Jueves'], [5, 'Viernes'], [6, 'Sábado'], [0, 'Domingo']] as const;
const hora = (h: number) => (h === 24 ? 'Fin del día' : `${h % 12 || 12}:00 ${h < 12 ? 'a. m.' : 'p. m.'}`);
const horas = (de: number, a: number) => Array.from({ length: a - de + 1 }, (_, i) => ({ valor: String(de + i), etiqueta: hora(de + i) }));

/** eco-12 · Cuándo habla Eco sin que le pregunten: al empezar el día y antes de terminarlo. */
export function SaludoEco({ s, nombre, onCambiar }: { s: AjustesSaludo; nombre: string; onCambiar: (x: Partial<AjustesSaludo>) => void }) {
  const alReves = s.dia && s.hasta <= s.desde, sinDias = (s.dia || s.cierre) && !s.dias.length;
  const marcar = <T,>(l: readonly T[], x: T, si: boolean) => (si ? [...l, x] : l.filter((y) => y !== x));
  return (
    <Card className="gap-6 p-6 max-sm:p-4">
      <h3 className="m-0 text-base font-semibold">Saludo</h3>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
        <div className="pointer-coarse:*:min-h-12"><Interruptor checked={s.dia} onChange={(e) => onCambiar({ dia: e.target.checked })} etiqueta="Decir cómo va el día al entrar" /></div>
        {s.dia && (
          <div className="grid grid-cols-2 gap-4 max-xs:grid-cols-1 md:gap-x-6">
            <Seleccion etiqueta="Desde" valor={String(s.desde)} opciones={horas(0, 23)} onCambiar={(v) => onCambiar({ desde: Number(v) })} />
            <Seleccion etiqueta="Hasta" valor={String(s.hasta)} opciones={horas(1, 24)} error={alReves ? 'Termina antes de empezar.' : undefined} onCambiar={(v) => onCambiar({ hasta: Number(v) })} />
          </div>
        )}
        </div>
        <div className="flex flex-col gap-2">
        <div className="pointer-coarse:*:min-h-12"><Interruptor checked={s.cierre} onChange={(e) => onCambiar({ cierre: e.target.checked })} etiqueta="Avisar por la tarde si queda algo por atender" /></div>
        {s.cierre && <div className="grid grid-cols-2 gap-4 max-xs:grid-cols-1 md:gap-x-6"><Seleccion etiqueta="A partir de" valor={String(s.hora_cierre)} opciones={horas(12, 22)} onCambiar={(v) => onCambiar({ hora_cierre: Number(v) })} /></div>}
        </div>
      </div>
      {(s.dia || s.cierre) && (
        <>
          <div className="flex flex-col gap-2">
            <h4 className="m-0 text-sm font-semibold">Días</h4>
            <GrupoOpciones multiple etiqueta="Días en que saluda" columnas={4}>
              {DIAS.map(([n, txt]) => <Opcion key={n} multiple seleccionado={s.dias.includes(n)} onClick={() => onCambiar({ dias: marcar(s.dias, n, !s.dias.includes(n)).sort() })}>{txt}</Opcion>)}
            </GrupoOpciones>
            {sinDias && <p role="alert" className="m-0 text-sm text-destructive">Marca al menos un día.</p>}
          </div>
          <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
            <legend className="mb-2 p-0 text-sm font-semibold">A quién saluda</legend>
            <div className="grid grid-cols-3 gap-x-4 gap-y-2 max-md:grid-cols-2 max-xs:grid-cols-1">
              {PUBLICOS_GLOBO.map((p: PublicoGlobo) => <Casilla key={p} amplia className="pointer-coarse:min-h-12 pointer-coarse:items-center" etiqueta={NOMBRE_PUBLICO[p]} checked={s.publico.includes(p)} onCheckedChange={(si) => onCambiar({ publico: marcar(s.publico, p, si === true) })} />)}
            </div>
            <p className="m-0 text-xs text-muted-foreground">{s.publico.length ? 'Va según el panel principal que cada persona tiene en Usuarios.' : 'Sin marcar ninguno, saluda a todos.'}</p>
          </fieldset>
        </>
      )}
      <p className="m-0 text-sm text-muted-foreground">Lo que entra durante el día y el resumen de la semana avisan siempre. Quien apagó los avisos de {nombre} no oye nada de esto.</p>
    </Card>
  );
}
