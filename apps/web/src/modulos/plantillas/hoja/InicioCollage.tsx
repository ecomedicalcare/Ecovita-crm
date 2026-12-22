import { COLLAGE_INICIO0, type CollageInicio } from '@ecovita/shared';
import { Alternar } from '@/kit';
import { Casilla } from '@/components/ecognia/Chips';
import { CampoNumero } from '@/kit/documento/CampoNumero';
import { ColorPapel, MUESTRAS_FONDO, MUESTRAS_TINTA } from '@/kit/documento/ColorPapel';

/**
 * pl-pacs2 (Carlos, 22-dic-2026: «Valores de inicio»): con qué empieza cada collage nuevo de PACS. En el editor del
 * collage se cambia para ese collage; los ya guardados no cambian.
 */
const BLANCO: [string, string][] = [['Blanco', '#ffffff'], ...MUESTRAS_FONDO];
const CLARAS: [string, string][] = [['Blanco', '#ffffff'], ['Gris claro', '#f1f5f9'], ['Amarillo', '#facc15']];
const rotulo = (t: string, x: React.ReactNode) => <div className="flex min-w-0 flex-col gap-2"><span aria-hidden="true" className="text-sm font-medium">{t}</span>{x}</div>;
const ROT = [['numero', 'Número'], ['lado', 'Lado del estudio'], ['fecha', 'Fecha']] as const;

export function InicioCollage({ valor, onCambio }: { valor: CollageInicio | undefined; onCambio: (c: CollageInicio) => void }) {
  const c = valor ?? COLLAGE_INICIO0, poner = (x: Partial<CollageInicio>) => onCambio({ ...c, ...x });
  const algun = c.rotulos.numero || c.rotulos.lado || c.rotulos.fecha;
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <p className="m-0 text-sm text-muted-foreground">Cada collage nuevo empieza así; en el estudio se puede cambiar para ese collage. Los collages guardados no cambian.</p>
      <fieldset className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
        <legend className="mb-2 p-0 text-sm font-semibold">Separación y borde</legend>
        <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-3">
          <CampoNumero etiqueta="Separación entre imágenes" min={0} max={60} step={1} entero vacio={0} valor={c.espaciado} onValor={(v) => poner({ espaciado: v ?? 0 })} />
          <CampoNumero etiqueta="Margen del collage" min={0} max={80} step={1} entero vacio={0} valor={c.margen} onValor={(v) => poner({ margen: v ?? 0 })} />
          <CampoNumero etiqueta="Borde de cada imagen" min={0} max={30} step={1} entero vacio={0} valor={c.borde} onValor={(v) => poner({ borde: v ?? 0 })} />
        </div>
        {c.borde > 0 && <ColorPapel etiqueta="Color del borde" valor={c.bordeColor} onCambiar={(v) => poner({ bordeColor: v ?? '#ffffff' })} muestras={BLANCO} siempre={false} />}
        {rotulo('Fondo del collage', <Alternar etiqueta="Fondo del collage" valor={c.fondo} onCambiar={(v) => poner({ fondo: v as CollageInicio['fondo'] })}
          opciones={[{ valor: 'blanco', etiqueta: 'Blanco' }, { valor: 'negro', etiqueta: 'Negro' }, { valor: 'gris', etiqueta: 'Gris' }, { valor: 'personalizado', etiqueta: 'Otro' }]} />)}
        {c.fondo === 'personalizado' && <ColorPapel etiqueta="Color del fondo" valor={c.fondoColor} onCambiar={(v) => poner({ fondoColor: v ?? '#ffffff' })} muestras={[...BLANCO, ...MUESTRAS_TINTA]} siempre={false} />}
      </fieldset>
      <fieldset className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
        <legend className="mb-2 p-0 text-sm font-semibold">Rótulos de cada imagen</legend>
        <div className="flex min-w-0 flex-wrap gap-x-6 gap-y-4">
          {ROT.map(([k, t]) => <Casilla key={k} etiqueta={t} checked={c.rotulos[k]} onCheckedChange={(v) => poner({ rotulos: { ...c.rotulos, [k]: v === true } })} />)}
        </div>
        {algun && <>
          <CampoNumero etiqueta="Tamaño de la letra (% del de siempre)" min={70} max={160} step={5} entero vacio={100} valor={c.rotuloTamano} onValor={(v) => poner({ rotuloTamano: v ?? 100 })} />
          <ColorPapel etiqueta="Color de la letra" valor={c.rotuloColor} onCambiar={(v) => poner({ rotuloColor: v ?? '#ffffff' })} muestras={[...CLARAS, ...MUESTRAS_TINTA]} siempre={false} />
        </>}
      </fieldset>
    </div>
  );
}
