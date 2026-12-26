import { Fragment } from 'react';
import { GRUPOS_LOGO, PAPELES_LOGO, type AjustesClinica, type ImagenClinica } from '@ecovita/shared';
import { Alternar, Apilado, Interruptor, Rotulo } from '@/kit';
import { VistaLogo, type AlinearLogo } from '@/components/ecognia/VistaLogo';
import { nombreDe, type Imgs } from './Datos';
import { Fila, Imagen, Medida, Tarjeta, srcImg } from './piezas';
import type { BorradorCl } from './useBorradorCl';
import { AYUDA, MEDIDAS } from '../clases';

/**
 * Mi empresa › Identidad en documentos (logo-2, docs/propuesta-logo-clinica.md §2.2, puntos 1–4; Carlos 13-dic-2026).
 * Los tres logos de la clínica, su tamaño y su posición en el papel, con la vista previa en vivo. El menú de Ecognia no
 * los usa: allí la clínica sale con su inicial (L3 = A). El logo para fondos oscuros reemplaza al de la pantalla TV.
 */
type P = { b: BorradorCl; img: Imgs; setImg: (k: ImagenClinica, v: string | null) => void };

const ALINEAR = [
  { valor: 'izquierda', etiqueta: 'Izquierda', icono: 'align-left' },
  { valor: 'centro', etiqueta: 'Centro', icono: 'align-center' },
  { valor: 'derecha', etiqueta: 'Derecha', icono: 'align-right' },
];
const TOPES = Object.values(PAPELES_LOGO).map(([n, , ancho, alto]) => `${n}: ${ancho} × ${alto} mm`).join(' · ');

export function SeccionIdentidad({ b, img, setImg }: P) {
  const a = b.aj!;
  const subir = (k: ImagenClinica) => (v: string | null) => setImg(k, v);
  return (
    <Apilado>
      <Tarjeta id="cfgLogos" icono="image" titulo="Logos de la clínica" desc="Salen en recetas, certificados, facturas, tickets, correos, la reserva en línea y la pantalla de turnos. El menú de Ecognia no los usa.">
        <Imagen clave="clinic_logo_path" titulo="Logo principal" src={img.clinic_logo_path} onCambio={subir('clinic_logo_path')}
          hint="PNG con fondo transparente · Máx 2 MB · Es el que se imprime. Sin él, los documentos salen solo con el nombre." />
        <Imagen clave="clinic_logo_white_path" titulo="Logo para fondos oscuros (opcional)" oscuro src={img.clinic_logo_white_path} onCambio={subir('clinic_logo_white_path')}
          hint="PNG con letras claras · Máx 2 MB · Para la pantalla de turnos, la reserva y los correos en modo oscuro. Si falta, se usa el principal sobre una placa clara." />
        <Imagen clave="clinic_icono_path" titulo="Ícono cuadrado (opcional)" vacio="square" src={img.clinic_icono_path} onCambio={subir('clinic_icono_path')}
          hint="Cuadrado, de al menos 512 × 512 px · Para la tarjeta de la reserva, la vista previa del enlace en WhatsApp y la cabecera de los correos. Si falta, se acomoda el principal en el cuadro." />
      </Tarjeta>

      <Tarjeta id="cfgLogoPapel" icono="ruler" tinte="teal" titulo="Tamaño y posición en el papel" desc="Una sola medida para todos los papeles: cada uno la respeta hasta su tope.">
        <div className={MEDIDAS}>
          <Medida b={b} k="clinic_logo_width_mm" etiqueta="Ancho (mm)" min={8} max={60} />
          <Medida b={b} k="clinic_logo_height_mm" etiqueta="Alto máximo (mm, 0 = automático)" min={0} max={40} />
          <small className={AYUDA}>Recomendado: 22 mm de ancho y alto automático. Tope por papel (ancho × alto): {TOPES}.</small>
        </div>
        <div className="grid justify-items-start gap-2">
          <Rotulo>Posición del logo</Rotulo>
          <Alternar etiqueta="Posición del logo" opciones={ALINEAR} valor={a.clinic_logo_alinear} onCambiar={(v) => b.poner('clinic_logo_alinear', v as AjustesClinica['clinic_logo_alinear'])} />
        </div>
      </Tarjeta>

      <Tarjeta id="cfgLogoDonde" icono="layers" tinte="violet" titulo="Dónde sale el logo" desc="Apágalo en un grupo y ese grupo sale solo con el nombre de la clínica. La pantalla de turnos y su ticket se ajustan en Turnos › Encabezado.">
        {Object.values(GRUPOS_LOGO).map(([k, titulo, desc]) => (
          <Fragment key={k}>
            <Fila titulo={titulo} desc={desc}>
              <Interruptor checked={a[k]} onChange={(e) => b.poner(k, e.target.checked)} aria-label={`Logo en ${titulo.toLowerCase()}`} /></Fila>
            {/* Depende de «Tickets térmicos»: va justo debajo (proximidad) y se atenúa si está apagado (opción A, Carlos) */}
            {k === 'logo_tickets_mostrar' && (
              <Fila titulo="Tickets en blanco y negro" apagada={!a.logo_tickets_mostrar}
                desc={a.logo_tickets_mostrar ? 'Las impresoras térmicas solo imprimen negro: el logo en grises sale más nítido.' : 'Se usa solo cuando «Tickets térmicos» está encendido.'}>
                <Interruptor checked={a.logo_ticket_bn} disabled={!a.logo_tickets_mostrar} onChange={(e) => b.poner('logo_ticket_bn', e.target.checked)} aria-label="Tickets en blanco y negro" /></Fila>
            )}
          </Fragment>
        ))}
      </Tarjeta>

      <Tarjeta id="cfgLogoVista" icono="eye" titulo="Así se ve" desc="Cambia mientras subes los logos o mueves el tamaño y la posición. En modo oscuro, la reserva usa el logo para fondos oscuros.">
        <VistaLogo d={{
          principal: srcImg(img.clinic_logo_path), oscuro: srcImg(img.clinic_logo_white_path), icono: srcImg(img.clinic_icono_path),
          nombre: nombreDe(b), detalle: [a.clinic_rnc && `RNC ${a.clinic_rnc}`, a.clinic_phone].filter(Boolean).join(' · '),
          anchoMm: a.clinic_logo_width_mm, altoMm: a.clinic_logo_height_mm, alinear: a.clinic_logo_alinear as AlinearLogo, mostrar: a.clinic_logo_mostrar,
        }} />
      </Tarjeta>
    </Apilado>
  );
}
