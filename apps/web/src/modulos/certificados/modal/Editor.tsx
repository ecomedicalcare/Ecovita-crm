import type { ReactNode } from 'react';
import type { IdiomaCert, OpcionesCert, TipoCert } from '@ecovita/shared';
import { Boton, CampoArea, Interruptor, Rotulo, Seleccion } from '@/kit';
import { SeccionPanel } from '@/components/ecognia/Bloques';
import { GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { LISTA_EMITIR, TIPOS } from '../util';
import { listaIdiomas } from '../pdf/otros';
import { ElegirIdioma } from './ElegirIdioma';
import type { ErroresCert, FormCert } from './estado';
import { ConDetalle } from './piezas';
import { encabezado, pie } from './texto';

/**
 * Tipo (6, bloqueado al editar) e idioma con su bandera; el texto en tres partes (encabezado y cierre automáticos, cuerpo
 * editable) y las opciones del PDF y del envío como interruptores, en dos columnas.
 */
type Poner = (c: Partial<FormCert>) => void;
interface Props { f: FormCert; poner: Poner; op: OpcionesCert; edicion: boolean; errores: ErroresCert; cambiarTipo: (t: TipoCert) => void; cambiarIdioma: (i: IdiomaCert) => void; restaurar: () => void }

export function TipoIdioma({ f, edicion, cambiarTipo, cambiarIdioma }: Pick<Props, 'f' | 'edicion' | 'cambiarTipo' | 'cambiarIdioma'>) {
  return (
    <SeccionPanel className="gap-4" titulo="Tipo e idioma" icono="clipboard-list">
      <GrupoOpciones etiqueta="Tipo de certificado">
        {LISTA_EMITIR.map((k) => <Opcion key={k} icono={TIPOS[k].ico} seleccionado={f.tipo === k} disabled={edicion && f.tipo !== k} onClick={() => !edicion && f.tipo !== k && cambiarTipo(k)}>{TIPOS[k].corto}</Opcion>)}
      </GrupoOpciones>
      <div className="grid gap-2"><Rotulo>Idioma</Rotulo>
        <ElegirIdioma valor={f.idioma} idiomas={listaIdiomas()} onCambiar={cambiarIdioma} etiqueta="Idioma del certificado" /></div>
    </SeccionPanel>
  );
}

/** Parte del texto que pone sola el sistema. */
const Automatico = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <div className="grid gap-1.5"><Rotulo>{titulo}</Rotulo><div className="rounded-md bg-muted px-3 py-2 text-sm leading-relaxed break-words text-foreground">{children}</div></div>);

export function Editor({ f, poner, op, edicion, errores, restaurar }: Omit<Props, 'cambiarTipo' | 'cambiarIdioma'>) {
  const interruptor = (k: 'tablaPac' | 'cofirma' | 'autoCorreo' | 'autoWa', titulo: string, detalle: string) => (
    <Interruptor checked={f[k]} onChange={(e) => poner({ [k]: e.target.checked })} etiqueta={<ConDetalle titulo={titulo}>{detalle}</ConDetalle>} />);
  return (
    <>
      <SeccionPanel className="gap-4" titulo="Texto del certificado" icono="file-text" extra={<Boton variante="ghost" tamano="sm" className="pointer-coarse:min-h-12" icono="rotate-ccw" onClick={restaurar} title="Volver a la plantilla del tipo e idioma">Restaurar</Boton>}>
        <Automatico titulo="Encabezado (automático)">
          {f.med || f.pac ? <span dangerouslySetInnerHTML={{ __html: encabezado(f.med, f.pac, f.tipo, f.idioma) }} /> : 'Elige el médico y el paciente para armar el encabezado…'}
        </Automatico>
        <CampoArea etiqueta="Cuerpo del certificado" rows={6} error={errores.cuerpo} claseEntrada="min-h-32 leading-relaxed" value={f.cuerpo} onChange={(e) => poner({ cuerpo: e.target.value })} placeholder="El texto del certificado aparecerá aquí…" />
        <Automatico titulo="Cierre (automático)">{pie(f.idioma)}</Automatico>
      </SeccionPanel>
      <SeccionPanel className="gap-4" titulo="Opciones del PDF y del envío" icono="sliders-horizontal">
        <div className="grid gap-4 sm:grid-cols-2">
          {interruptor('tablaPac', 'Tabla de datos del paciente', 'Los datos ya van en el encabezado')}
          {!edicion && <>{interruptor('cofirma', 'Co-firma', 'Ej.: evaluador y supervisor')}
            {interruptor('autoCorreo', 'Enviar por correo al emitir', 'Con el PDF adjunto')}
            {interruptor('autoWa', 'Enviar por WhatsApp al emitir', 'Con el enlace de validación')}</>}
        </div>
        {!edicion && (f.cofirma || f.tipo === 'laboral') && <div className="grid items-start gap-4 sm:grid-cols-2">
          {f.cofirma && <Seleccion etiqueta="Médico co-firmante" obligatorio placeholder="Selecciona el médico" error={errores.cofirmante} valor={f.cofirmante ? String(f.cofirmante) : undefined} onCambiar={(v) => poner({ cofirmante: Number(v) || 0 })}
            opciones={op.medicos.map((m) => ({ valor: String(m.id), etiqueta: `${m.nombre} ${m.apellido}` }))} />}
          {f.tipo === 'laboral' && <Seleccion etiqueta="Empresa o convenio (opcional)" ayuda="El PDF lleva su logo." valor={f.empresa ? String(f.empresa) : ''} onCambiar={(v) => poner({ empresa: Number(v) || 0 })}
            opciones={[{ valor: '', etiqueta: 'Sin empresa (particular)' }, ...op.empresas.map((e) => ({ valor: String(e.id), etiqueta: e.nombre }))]} />}
        </div>}
      </SeccionPanel>
    </>
  );
}
