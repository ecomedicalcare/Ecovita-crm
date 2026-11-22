import { Boton, Interruptor } from '@/kit';
import type { Aviso } from './useInforme';
import * as pdf from '../pdf';

/**
 * Barra fija del informe (px-bar del CRM): estado del guardado a la izquierda y, a la derecha, Vista previa / Guardar
 * borrador / Firmar y finalizar mientras se edita, o Re-editar / Imprimir / Descargar con el informe firmado. Ctrl+S guarda.
 */
interface P { id: number; aviso: Aviso; firmado: boolean; cancelado: boolean; puedeReabrir: boolean; guardar: () => void; firmar: () => void; reabrir: () => void; previa: () => void; enviar: () => void; puedeEnviar: boolean; alFirmarEnviar: boolean; setAlFirmarEnviar: (v: boolean) => void }

export function Barra({ id, aviso, firmado, cancelado, puedeReabrir, guardar, firmar, reabrir, previa, enviar, puedeEnviar, alFirmarEnviar, setAlFirmarEnviar }: P) {
  return (
    <div className="px-bar ck-barra-fija" role="region" aria-label="Acciones del informe">
      <div className="px-bar__info" aria-live="polite">
        <span className={`px-bar__dot is-${aviso.tono}`} aria-hidden="true" />
        <span>{aviso.txt}</span>
        {!firmado && !cancelado && <span className="px-bar__kbd"><kbd>Ctrl</kbd>+<kbd>S</kbd> guarda el borrador</span>}
      </div>
      <div className="px-bar__acts">
        {firmado ? <>
          {puedeReabrir && !cancelado && <Boton variante="warn" icono="pencil" onClick={reabrir}>Re-editar informe firmado</Boton>}
          <Boton variante="ghost" icono="printer" onClick={() => pdf.verPdf(id, true)}>Imprimir</Boton>
          <Boton variante="ghost" icono="download" onClick={() => pdf.descargarPdf(id)}>Descargar</Boton>
          {puedeEnviar && <Boton variante="primary" icono="send" onClick={enviar}>Enviar al paciente</Boton>}
        </> : !cancelado && <>
          {puedeEnviar && <Interruptor checked={alFirmarEnviar} onChange={(e) => setAlFirmarEnviar(e.target.checked)} etiqueta="Al firmar, enviar" title="Al firmar se abre el envío al paciente, con su correo ya cargado" />}
          <Boton variante="ghost" icono="file-search" onClick={previa} title="Ver el PDF como quedará al firmar (no guarda ni firma)">Vista previa</Boton>
          <Boton variante="ghost" icono="save" onClick={guardar}>Guardar borrador</Boton>
          <Boton variante="ok" icono="badge-check" onClick={firmar}>Firmar y finalizar</Boton>
        </>}
      </div>
    </div>
  );
}
