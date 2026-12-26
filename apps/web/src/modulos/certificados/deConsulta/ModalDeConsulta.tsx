import { useEffect, useRef, useState } from 'react';
import type { MedicoCert, OpcionesCert, PacienteCert, TipoDeConsulta } from '@ecovita/shared';
import { Boton, Campo, CampoArea, Cargando, Fecha, Hora, Modal, confirmar, toast } from '@/kit';
import { useSalirSinGuardar } from '@/components/ecognia/Formulario';
import { abrirEspera } from '@/lib/ventanaDoc';
import { claveDetalle, detalle, enviar } from '../api';
import { desarmar, textoFinal } from '../modal/texto';
import { TIPOS, dmy, dr } from '../util';
import { VACIO, actualizar, diferencias, escribir, formDe, hastaReposo, leer, redactar, revisar, type FormDeConsulta, type Redaccion } from './texto';
import '@/estilos/modulos-propios.css';

/**
 * Licencia médica y constancia de asistencia (con-4): salen de la consulta con el paciente, el médico, el diagnóstico y la
 * hora de llegada ya puestos. El encabezado, la fecha, la firma y el sello los pone solo el PDF.
 */
export type PedidoDeConsulta =
  | {
      tipo: TipoDeConsulta;
      consulta: number;
      medico: MedicoCert;
      paciente: PacienteCert;
      dx: string;
      fecha: string;
      llegada: string | null;
      salida: string;
    }
  | { editar: number };
interface Props {
  pedido: PedidoDeConsulta;
  op: OpcionesCert;
  onCerrar: () => void;
  /** Al guardar. `ventana`: la que espera el PDF («Guardar e imprimir»). */
  alGuardar?: (id: number, msg: string, ventana?: Window | null) => void;
}
interface Hoja {
  tipo: TipoDeConsulta;
  consulta: number | null;
  medico: MedicoCert | null;
  paciente: PacienteCert;
  f: FormDeConsulta;
  /** El idioma en que quedó: al corregirlo no vuelve a español (Traducir lo cambia). */
  idioma: string;
  r: Redaccion;
}
async function abrir(p: PedidoDeConsulta, op: OpcionesCert): Promise<Hoja> {
  if ('tipo' in p) {
    const f = { ...VACIO, dx: p.dx, inicio: p.fecha, llegada: p.llegada ?? '', salida: p.salida };
    return { ...p, f, idioma: 'es', r: redactar(p.tipo, f, op.plantillas, p.paciente) };
  }
  const d = await detalle(claveDetalle(p.editar));
  if (d.estado !== 'activo') throw new Error('Un documento anulado ya no se edita.');
  const f = formDe(d),
    tipo = d.tipo as TipoDeConsulta,
    idioma = d.idioma || 'es';
  return { tipo, consulta: d.consulta_id, medico: d.medico, paciente: d.paciente, idioma, f, r: leer(desarmar(d.texto_personalizado ?? '').cuerpo, tipo, f, idioma) };
}

export function ModalDeConsulta({ pedido, op, onCerrar, alGuardar }: Props) {
  const [h, setH] = useState<Hoja | null>(null);
  const [sucio, setSucio] = useState(false);
  const [intento, setIntento] = useState(false);
  const [ocupado, setOcupado] = useState<'' | 'guardar' | 'imprimir'>('');
  const caja = useRef<HTMLDivElement>(null);
  const preguntar = useSalirSinGuardar(sucio);
  const editar = 'editar' in pedido;
  useEffect(() => {
    let vivo = true;
    abrir(pedido, op)
      .then((x) => vivo && setH(x))
      .catch((e: Error) => {
        toast('error', e.message);
        onCerrar();
      });
    return () => {
      vivo = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- se monta una vez por documento

  const poner = (c: Partial<FormDeConsulta>) => {
    setSucio(true);
    setH((x) => {
      if (!x) return x;
      const f = { ...x.f, ...c };
      return { ...x, f, r: actualizar(x.r, x.tipo, f) };
    });
  };
  const errores = h ? revisar(h.tipo, h.f, h.r.s) : {},
    e = intento ? errores : {};

  const guardar = async (imprimir: boolean) => {
    if (!h || ocupado) return;
    setIntento(true);
    if (Object.keys(errores).length) {
      requestAnimationFrame(() => caja.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    const dif = diferencias(h.r.s, h.tipo, h.f, h.idioma);
    if (
      dif.length &&
      !(await confirmar({ title: 'El texto no coincide con los campos', text: `${dif.join(' ')} Corrígelo antes de firmar, o guárdalo si así lo quieres.`, confirmButtonText: 'Guardar así', cancelButtonText: 'Corregir' })).isConfirmed
    )
      return;
    const { f } = h,
      espera = imprimir ? abrirEspera() : undefined;
    setOcupado(imprimir ? 'imprimir' : 'guardar');
    try {
      const r = await enviar<{ msg: string; cert_id: number }>(editar ? 'editar' : 'crear', {
        ...(editar ? { cert_id: pedido.editar } : { paciente_id: h.paciente.id, consulta_id: h.consulta }),
        tipo_certificado: h.tipo,
        idioma_certificado: h.idioma,
        medico_ref_id: h.medico?.id ?? '',
        dirigido_a: f.dirigido.trim(),
        fecha_inicio: f.inicio,
        texto_personalizado: textoFinal(h.r.s, false),
        apto: '1',
        sv_incluir_en_pdf: '0',
        ...(h.tipo === 'licencia' ? { reposo_dias: f.dias, diagnostico: f.dx.trim() } : { hora_llegada: f.llegada, hora_salida: f.salida }),
      });
      setSucio(false);
      onCerrar();
      if (alGuardar) alGuardar(r.cert_id, r.msg, espera);
      else {
        espera?.close();
        toast('ok', r.msg);
      }
    } catch (x) {
      espera?.close();
      toast('error', x instanceof Error ? x.message : 'No se pudo guardar.');
      setOcupado('');
    }
  };

  const tipo = h ? TIPOS[h.tipo] : null,
    hasta = h ? hastaReposo(h.f.inicio, h.f.dias) : '';
  const plantilla = h && h.idioma === 'es' ? redactar(h.tipo, h.f, op.plantillas, h.paciente) : null;
  return (
    <Modal
      abierto
      onCerrar={onCerrar}
      antesDeCerrar={preguntar}
      icono={tipo?.ico ?? 'file-badge'}
      titulo={tipo ? `${editar ? 'Editar: ' : ''}${tipo.lbl}` : 'Documento'}
      subtitulo={h ? `${h.paciente.nombre} ${h.paciente.apellido}${h.medico ? ` · Firma ${dr(h.medico.sexo)} ${h.medico.nombre} ${h.medico.apellido}` : ''}` : undefined}
      pie={
        <div className="ml-auto flex flex-wrap gap-2 max-md:w-full">
          <Boton onClick={() => void preguntar().then((si) => si && onCerrar())}>Cancelar</Boton>
          <Boton variante={alGuardar ? undefined : 'primary'} icono="save" ocupado={ocupado === 'guardar'} disabled={!h || !!ocupado} onClick={() => void guardar(false)}>
            Guardar
          </Boton>
          {alGuardar && (
            <Boton variante="primary" icono="printer" ocupado={ocupado === 'imprimir'} disabled={!h || !!ocupado} onClick={() => void guardar(true)}>
              Guardar e imprimir
            </Boton>
          )}
        </div>
      }
    >
      {!h ? (
        <Cargando n={2} />
      ) : (
        <div ref={caja} className="grid gap-4">
          <Campo
            etiqueta="Dirigido a (opcional)"
            ayuda="La empresa, la escuela o el seguro. Sale al principio del documento."
            maxLength={150}
            value={h.f.dirigido}
            onChange={(x) => poner({ dirigido: x.target.value })}
          />
          {h.tipo === 'licencia' ? (
            <>
              <div className="grid items-start gap-4 sm:grid-cols-2">
                <Fecha etiqueta="Reposo desde" obligatorio valor={h.f.inicio} onCambiar={(v) => poner({ inicio: v })} error={e.inicio} />
                <Campo
                  etiqueta="Días de reposo"
                  obligatorio
                  inputMode="numeric"
                  maxLength={3}
                  value={h.f.dias}
                  onChange={(x) => poner({ dias: x.target.value.replace(/\D/g, '') })}
                  error={e.dias}
                  ayuda={hasta ? `Hasta el ${dmy(hasta)}. El primer día cuenta.` : undefined}
                />
              </div>
              <Campo
                etiqueta="Diagnóstico (opcional)"
                ayuda="Si lo dejas vacío, el documento no lo menciona."
                maxLength={255}
                value={h.f.dx}
                onChange={(x) => poner({ dx: x.target.value })}
              />
            </>
          ) : (
            <>
              <div className="grid items-start gap-4 sm:grid-cols-3">
                <Fecha etiqueta="Día" obligatorio valor={h.f.inicio} onCambiar={(v) => poner({ inicio: v })} error={e.inicio} />
                <Hora etiqueta="Llegó" obligatorio valor={h.f.llegada} onCambiar={(v) => poner({ llegada: v })} error={e.llegada} />
                <Hora etiqueta="Salió" obligatorio valor={h.f.salida} onCambiar={(v) => poner({ salida: v })} error={e.salida} />
              </div>
              {!editar && (
                <Campo
                  etiqueta="Motivo de la visita"
                  ayuda="No pongas aquí el diagnóstico: este documento lo lee la empresa o la escuela."
                  maxLength={120}
                  value={h.f.motivo}
                  onChange={(x) => poner({ motivo: x.target.value })}
                />
              )}
            </>
          )}
          <div className="grid gap-2">
            <CampoArea
              etiqueta="Texto del documento"
              obligatorio
              rows={4}
              maxLength={2000}
              value={h.r.s}
              error={e.texto}
              ayuda={
                h.idioma === 'es'
                  ? 'El encabezado con los datos del médico y del paciente, la fecha, la firma y el sello se ponen solos.'
                  : 'Este documento está traducido: si cambias un dato arriba, cámbialo también aquí.'
              }
              onChange={(x) => {
                const texto = x.target.value;
                setSucio(true);
                setH((y) => y && { ...y, r: escribir(y.r, texto) });
              }}
            />
            {plantilla && h.r.s !== plantilla.s && (
              <Boton
                tamano="sm"
                icono="rotate-ccw"
                className="justify-self-start pointer-coarse:min-h-12"
                onClick={() => {
                  setSucio(true);
                  setH((y) => y && { ...y, r: redactar(y.tipo, y.f, op.plantillas, y.paciente) });
                }}
              >
                Volver al texto de la plantilla
              </Boton>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
