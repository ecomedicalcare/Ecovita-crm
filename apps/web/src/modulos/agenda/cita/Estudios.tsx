import type { OpcionesAgenda } from '@ecovita/shared';
import { cn } from '@/lib/utils';
import { Alternar, Boton, BotonIcono } from '@/kit';
import { Seleccion, Campo } from '@/components/ecognia/Campos';
import { SeccionPanel } from '@/components/ecognia/Bloques';
import { dinero } from '../util';
import { NombreCompleto } from '@/components/ecognia/NombreCompleto';
import { lineaVacia, neto, subtotal, total, type ErrorCampo, type FormCita, type Poner } from './estado';

/**
 * Estudios de la cita: cada uno con su costo, su médico (o el de la cita) y, si hace falta, su propio descuento; debajo, el
 * descuento de la cita sobre la suma y el total. Campos del kit (Carlos, 2-dic-2026).
 */
type Linea = FormCita['estudios'][number];
const TIPOS = [
  { valor: 'porcentaje', etiqueta: '%' },
  { valor: 'monto', etiqueta: 'RD$' },
];
const solo = (s: string) => s.replace(/[^\d.]/g, '');

export function Estudios({ f, poner, op, para }: { f: FormCita; poner: Poner; op: OpcionesAgenda; para?: ErrorCampo }) {
  const set = (i: number, c: Partial<Linea>) =>
    poner(
      'estudios',
      f.estudios.map((e, k) => (k === i ? { ...e, ...c } : e)),
    );
  const medicos = [
    { valor: '0', etiqueta: 'Médico de la cita' },
    ...op.medicos.map((m) => ({ valor: String(m.id), etiqueta: `${m.titulo} ${m.nombre} ${m.apellido}` })),
  ];
  const conDesc = f.descuento_tipo !== 'ninguno';
  // Carlos, 29-dic-2026: sin «Cambiar precios y descuentos» el costo es el del catálogo y no se da descuento
  const pr = op.perm.precios;
  return (
    <SeccionPanel
      titulo="Estudios"
      icono="clipboard-list"
      extra={
        <Boton
          variante="ghost"
          tamano="sm"
          icono="plus"
          onClick={() => poner('estudios', [...f.estudios, lineaVacia()])}
        >
          Agregar estudio
        </Boton>
      }
    >
      <datalist id="agEstudiosList">
        {op.estudios.map((e) => (
          <option key={e.id} value={e.nombre} />
        ))}
      </datalist>
      <ul className="m-0 flex list-none flex-col divide-y divide-border rounded-lg border border-border p-0">
        {f.estudios.map((e, i) => (
          <li key={i} className="flex min-w-0 flex-wrap items-start gap-2 p-2">
            <NombreCompleto texto={e.estudio} className="flex-1 basis-48 self-start">
            <Campo
              className="min-w-0"
              list="agEstudiosList"
              placeholder="Estudio o servicio"
              aria-label="Estudio"
              error={i === 0 ? para?.('estudios').error : undefined}
              value={e.estudio}
              onChange={(x) => {
                const it = op.estudios.find((o) => o.nombre === x.target.value);
                set(i, {
                  estudio: x.target.value,
                  item_id: it?.id ?? null,
                  ...(it && it.precio != null && (!e.costo || !pr) ? { costo: String(it.precio) } : {}),
                });
              }}
            />
            </NombreCompleto>
            <Campo
              className="w-28 flex-none"
              inputMode="decimal"
              placeholder="0.00"
              aria-label="Costo"
              readOnly={!pr && e.item_id != null}
              title={
                !pr && e.item_id != null
                  ? 'Precio del catálogo (cambiarlo pide «Cambiar precios y descuentos»)'
                  : undefined
              }
              value={e.costo}
              onChange={(x) => set(i, { costo: solo(x.target.value) })}
            />
            <Seleccion
              className="flex-1 basis-40 sm:max-w-52"
              aria-label="Médico de este estudio"
              opciones={medicos}
              valor={String(e.medico_id ?? 0)}
              onCambiar={(v) => set(i, { medico_id: Number(v) || null })}
            />
            <span className="flex flex-none items-center gap-2">
              {(pr || e.descuento_tipo !== 'ninguno') && (
                <BotonIcono
                  icono="percent"
                  etiqueta={
                    e.descuento_tipo === 'ninguno'
                      ? 'Descuento solo para este estudio'
                      : 'Quitar el descuento de este estudio'
                  }
                  className={cn(e.descuento_tipo !== 'ninguno' && 'bg-muted text-foreground')}
                  aria-pressed={e.descuento_tipo !== 'ninguno'}
                  onClick={() =>
                    set(
                      i,
                      e.descuento_tipo === 'ninguno'
                        ? { descuento_tipo: 'porcentaje' }
                        : { descuento_tipo: 'ninguno', descuento_valor: '' },
                    )
                  }
                  disabled={!pr}
                />
              )}
              <BotonIcono
                icono="x"
                etiqueta="Quitar este estudio"
                disabled={f.estudios.length === 1}
                onClick={() =>
                  poner(
                    'estudios',
                    f.estudios.filter((_, k) => k !== i),
                  )
                }
              />
            </span>
            {e.descuento_tipo !== 'ninguno' && (
              <div className="flex w-full flex-wrap items-center gap-2 rounded-md bg-muted/60 p-2 text-xs">
                <span className="text-muted-foreground">Descuento de este estudio</span>
                <Alternar
                  etiqueta="Tipo de descuento"
                  deshabilitado={!pr}
                  valor={e.descuento_tipo}
                  onCambiar={(v) => set(i, { descuento_tipo: v as Linea['descuento_tipo'] })}
                  opciones={TIPOS}
                />
                <Campo
                  className="w-24 flex-none"
                  inputMode="decimal"
                  aria-label="Valor del descuento de este estudio"
                  readOnly={!pr}
                  placeholder={e.descuento_tipo === 'porcentaje' ? '10' : '500'}
                  value={e.descuento_valor}
                  onChange={(x) => set(i, { descuento_valor: solo(x.target.value) })}
                />
                <b className="ml-auto inline-flex items-baseline gap-1.5 text-sm text-foreground tabular-nums">
                  {e.costo ? (
                    <>
                      <small className="text-xs font-medium text-muted-foreground line-through">
                        {dinero(Number(e.costo) || 0)}
                      </small>
                      {dinero(neto(e))}
                    </>
                  ) : (
                    '—'
                  )}
                </b>
              </div>
            )}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Alternar
          etiqueta="Descuento de la cita"
          deshabilitado={!pr}
          valor={f.descuento_tipo}
          onCambiar={(v) => poner('descuento_tipo', v as FormCita['descuento_tipo'])}
          opciones={[{ valor: 'ninguno', etiqueta: 'Sin descuento' }, ...TIPOS]}
        />
        {conDesc && (
          <>
            <Campo
              className="w-24 flex-none"
              inputMode="decimal"
              aria-label="Valor del descuento"
              readOnly={!pr}
              placeholder={f.descuento_tipo === 'porcentaje' ? '10' : '500'}
              value={f.descuento_valor}
              onChange={(x) => poner('descuento_valor', solo(x.target.value))}
            />
            <Campo
              className="min-w-0 flex-1 basis-40"
              aria-label="Motivo del descuento"
              readOnly={!pr}
              placeholder="Motivo (opcional)"
              maxLength={150}
              value={f.descuento_motivo}
              onChange={(x) => poner('descuento_motivo', x.target.value)}
            />
          </>
        )}
        <span className="ml-auto flex flex-col items-end text-foreground tabular-nums">
          {conDesc && <small className="text-xs text-muted-foreground line-through">{dinero(subtotal(f))}</small>}
          <b className="text-lg font-semibold">{dinero(total(f))}</b>
        </span>
      </div>
    </SeccionPanel>
  );
}
