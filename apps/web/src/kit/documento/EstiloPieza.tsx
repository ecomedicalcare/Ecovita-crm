import { PIEZAS_SISTEMA, avisosContraste, type EstiloPieza as Estilo, type PaginaDoc, type PiezaSistema } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { Alternar } from '../Alternar';
import { Boton } from '../Boton';
import { Campo, Seleccion } from '@/components/ecognia/Campos';
import { ColorPapel, MUESTRAS_FONDO, MUESTRAS_TINTA } from './ColorPapel';

/**
 * pl-pacs1 (plan `docs/plan-pacs-completo.md` §B): el estilo propio de la pieza elegida. Se elige en la lista o
 * tocándola en la vista previa. Cada cambio se ve al instante en la vista previa; lo que se deja «de siempre» no cambia.
 */
type Props = {
  piezas: PiezaSistema[]; pieza: PiezaSistema; onPieza: (p: PiezaSistema) => void;
  estilo: Estilo | undefined; onCambio: (e: Estilo | undefined) => void; hoja: Pick<PaginaDoc, 'colorTexto' | 'colorTitulos' | 'fondo'>;
};

/** Número de un campo: vacío = sin valor; fuera de rango se acota. */
const num = (v: string, min: number, max: number) => (v === '' ? undefined : Math.min(max, Math.max(min, Number(v))));
/** Rótulo visible sobre un Alternar (su etiqueta es solo para lectores de pantalla). */
const rotulo = (t: string, x: React.ReactNode) => <div className="flex min-w-0 flex-col gap-2"><span aria-hidden="true" className="text-sm font-medium">{t}</span>{x}</div>;
/** 1.41 → «1,4» (la coma decimal de los textos de la pantalla). */
const razon = (r: number) => (Math.round(r * 10) / 10).toString().replace('.', ',');
const RELLENO = [['sup', 'Arriba'], ['inf', 'Abajo'], ['izq', 'Izquierda'], ['der', 'Derecha']] as const;

export function EstiloPieza({ piezas, pieza, onPieza, estilo, onCambio, hoja }: Props) {
  const e = estilo ?? {};
  /** Pone o quita un campo; si no queda ninguno, la pieza vuelve a no tener estilo. */
  const poner = (cambio: Partial<Estilo>) => {
    const n = Object.fromEntries(Object.entries({ ...e, ...cambio }).filter(([, v]) => v !== undefined)) as Estilo;
    onCambio(Object.keys(n).length ? n : undefined);
  };
  const avisos = avisosContraste({ [pieza]: e }, hoja);
  const relleno = e.relleno ?? { sup: 0, inf: 0, izq: 0, der: 0 };
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div className="flex min-w-0 flex-col gap-2">
        <Seleccion etiqueta="Pieza" valor={pieza} onCambiar={(v) => onPieza(v as PiezaSistema)} opciones={piezas.map((p) => ({ valor: p, etiqueta: PIEZAS_SISTEMA[p] }))} />
        <p className="m-0 text-sm text-muted-foreground">También puedes tocar la pieza en la vista previa.</p>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        <ColorPapel etiqueta="Fondo" valor={e.fondo} onCambiar={(v) => poner({ fondo: v })} muestras={MUESTRAS_FONDO} />
        <ColorPapel etiqueta="Color de la letra" valor={e.color} onCambiar={(v) => poner({ color: v })} muestras={MUESTRAS_TINTA} />
        <ColorPapel etiqueta="Color de los títulos" valor={e.colorTitulo} onCambiar={(v) => poner({ colorTitulo: v })} muestras={MUESTRAS_TINTA} />
        {avisos.length > 0 && (
          <Aviso tono="aviso" titulo="Poco contraste">
            {avisos.map((a) => `${a.que === 'letra' ? 'la letra' : 'los títulos'} a ${razon(a.ratio)}:1`).join(' y ').replace(/^l/, 'L')} con el fondo. Se pide 4,5:1 como mínimo: la hoja también se imprime en blanco y negro.
          </Aviso>
        )}
      </div>

      <fieldset className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
        <legend className="mb-2 p-0 text-sm font-semibold">Borde y esquinas</legend>
        {rotulo('Borde', <Alternar etiqueta="Borde" valor={e.borde?.tipo ?? 'ninguno'} onCambiar={(v) => poner({ borde: v === 'ninguno' ? undefined : { grosor: e.borde?.grosor ?? 0.3, color: e.borde?.color ?? '#334155', tipo: v as 'fino' | 'doble' } })}
          opciones={[{ valor: 'ninguno', etiqueta: 'Sin borde' }, { valor: 'fino', etiqueta: 'Fino' }, { valor: 'doble', etiqueta: 'Doble' }]} />)}
        {e.borde && <>
          <Campo etiqueta="Grosor del borde (mm)" type="number" inputMode="decimal" min={0.2} max={2} step={0.1} value={e.borde.grosor}
            onChange={(x) => poner({ borde: { ...e.borde!, grosor: num(x.target.value, 0.2, 2) ?? 0.3 } })} />
          <ColorPapel etiqueta="Color del borde" valor={e.borde.color} onCambiar={(v) => poner({ borde: { ...e.borde!, color: v ?? '#334155' } })} muestras={MUESTRAS_TINTA} siempre={false} />
        </>}
        <Campo etiqueta="Radio de las esquinas (mm)" type="number" inputMode="decimal" min={0} max={6} step={0.5} value={e.radio ?? ''}
          onChange={(x) => poner({ radio: num(x.target.value, 0, 6) })} />
      </fieldset>

      <fieldset className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
        <legend className="mb-2 p-0 text-sm font-semibold">Relleno (mm)</legend>
        <div className="grid min-w-0 grid-cols-2 gap-4 sm:grid-cols-4">
          {RELLENO.map(([k, t]) => (
            <Campo key={k} etiqueta={t} type="number" inputMode="decimal" min={0} max={15} step={0.5} value={e.relleno ? relleno[k] : ''}
              onChange={(x) => {
                const n = { ...relleno, [k]: num(x.target.value, 0, 15) ?? 0 };
                poner({ relleno: Object.values(n).some((v) => v > 0) ? n : undefined });
              }} />
          ))}
        </div>
      </fieldset>

      <fieldset className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
        <legend className="mb-2 p-0 text-sm font-semibold">Franja propia</legend>
        {rotulo('Franja', <Alternar etiqueta="Franja" valor={e.franja?.lado ?? 'ninguna'} onCambiar={(v) => poner({ franja: v === 'ninguna' ? undefined : { grosor: e.franja?.grosor ?? 1.5, color: e.franja?.color ?? '#0e7490', lado: v as 'arriba' | 'izq' | 'abajo' } })}
          opciones={[{ valor: 'ninguna', etiqueta: 'Sin franja' }, { valor: 'arriba', etiqueta: 'Arriba' }, { valor: 'izq', etiqueta: 'Izquierda' }, { valor: 'abajo', etiqueta: 'Abajo' }]} />)}
        {e.franja && <>
          <Campo etiqueta="Grosor de la franja (mm)" type="number" inputMode="decimal" min={0.5} max={4} step={0.5} value={e.franja.grosor}
            onChange={(x) => poner({ franja: { ...e.franja!, grosor: num(x.target.value, 0.5, 4) ?? 1.5 } })} />
          <ColorPapel etiqueta="Color de la franja" valor={e.franja.color} onCambiar={(v) => poner({ franja: { ...e.franja!, color: v ?? '#0e7490' } })} muestras={MUESTRAS_TINTA} siempre={false} />
        </>}
      </fieldset>

      <fieldset className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
        <legend className="mb-2 p-0 text-sm font-semibold">Letra</legend>
        <Campo etiqueta="Tamaño (% del de siempre)" type="number" inputMode="numeric" min={70} max={160} step={5} value={e.tamano ?? ''}
          onChange={(x) => { const v = num(x.target.value, 70, 160); poner({ tamano: v === undefined || v === 100 ? undefined : Math.round(v) }); }} />
        {rotulo('Peso de la letra', <Alternar etiqueta="Peso de la letra" valor={e.peso ?? ''} onCambiar={(v) => poner({ peso: (v || undefined) as Estilo['peso'] })}
          opciones={[{ valor: '', etiqueta: 'De siempre' }, { valor: 'normal', etiqueta: 'Normal' }, { valor: 'negrita', etiqueta: 'Negrita' }]} />)}
        {rotulo('Alineación', <Alternar etiqueta="Alineación" valor={e.alin ?? ''} onCambiar={(v) => poner({ alin: (v || undefined) as Estilo['alin'] })}
          opciones={[{ valor: '', etiqueta: 'De siempre' }, { valor: 'izq', etiqueta: 'Izquierda' }, { valor: 'centro', etiqueta: 'Centro' }, { valor: 'der', etiqueta: 'Derecha' }]} />)}
      </fieldset>

      {estilo && <div><Boton variante="ghost" icono="rotate-ccw" onClick={() => onCambio(undefined)}>Quitar el estilo de la pieza</Boton></div>}
    </div>
  );
}
