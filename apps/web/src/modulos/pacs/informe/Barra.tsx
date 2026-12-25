import { Boton, Interruptor } from '@/kit';
import type { Aviso } from './useInforme';
import { BarraAcciones, Tecla } from '../comun/BarraAcciones';
import * as pdf from '../pdf';

/**
 * Barra fija del informe (la común de PACS): estado del guardado a la izquierda y, a la derecha, Vista previa / Guardar
 * borrador / Firmar y finalizar mientras se edita, o Re-editar / Imprimir / Descargar / Enviar con el informe firmado.
 * En el celular queda la acción principal y lo demás va al «⋯». Ctrl+S guarda.
 */
interface P { id: number; aviso: Aviso; firmado: boolean; cancelado: boolean; puedeReabrir: boolean; guardar: () => void; firmar: () => void; reabrir: () => void; previa: () => void; enviar: () => void; puedeEnviar: boolean; alFirmarEnviar: boolean; setAlFirmarEnviar: (v: boolean) => void }

export function Barra({ id, aviso, firmado, cancelado, puedeReabrir, guardar, firmar, reabrir, previa, enviar, puedeEnviar, alFirmarEnviar, setAlFirmarEnviar }: P) {
  const estado = { tono: aviso.tono === 'idle' ? 'muted' as const : aviso.tono, txt: aviso.txt };
  const imprimir = () => pdf.verPdf(id, true), descargar = () => pdf.descargarPdf(id);
  const reeditar = puedeReabrir && !cancelado;
  if (firmado) return (
    <BarraAcciones etiqueta="Acciones del informe" estado={estado} celular={[
      reeditar && { ico: 'pencil', txt: 'Re-editar informe firmado', fn: reabrir }, puedeEnviar && { ico: 'printer', txt: 'Imprimir', fn: imprimir }, { ico: 'download', txt: 'Descargar', fn: descargar }]}>
      {reeditar && <Boton variante="warn" icono="pencil" onClick={reabrir}>Re-editar informe firmado</Boton>}
      <Boton variante="ghost" icono="printer" data-principal={puedeEnviar ? undefined : ''} onClick={imprimir}>Imprimir</Boton>
      <Boton variante="ghost" icono="download" onClick={descargar}>Descargar</Boton>
      {puedeEnviar && <Boton variante="primary" icono="send" onClick={enviar}>Enviar al paciente</Boton>}
    </BarraAcciones>
  );
  if (cancelado) return <BarraAcciones etiqueta="Acciones del informe" estado={estado} celular={[]}>{null}</BarraAcciones>;
  return (
    <BarraAcciones etiqueta="Acciones del informe" estado={estado} nota={<><Tecla>Ctrl</Tecla>+<Tecla>S</Tecla> guarda el borrador</>}
      extra={puedeEnviar && <Interruptor checked={alFirmarEnviar} onChange={(e) => setAlFirmarEnviar(e.target.checked)} etiqueta="Al firmar, enviar" title="Al firmar se abre el envío al paciente, con su correo ya cargado" />}
      celular={[{ ico: 'file-search', txt: 'Vista previa', fn: previa }, { ico: 'save', txt: 'Guardar borrador', fn: guardar },
        puedeEnviar && { ico: alFirmarEnviar ? 'square-check' : 'square', txt: 'Al firmar, enviar al paciente', fn: () => setAlFirmarEnviar(!alFirmarEnviar) }]}>
      <Boton variante="ghost" icono="file-search" onClick={previa} title="Ver el PDF como quedará al firmar (no guarda ni firma)">Vista previa</Boton>
      <Boton variante="ghost" icono="save" onClick={guardar}>Guardar borrador</Boton>
      <Boton variante="ok" icono="badge-check" data-principal="" onClick={firmar}>Firmar y finalizar</Boton>
    </BarraAcciones>
  );
}
