import { Link } from 'react-router-dom';
import type { ClaveCorreo } from '@ecovita/shared';
import { Icono } from '@/kit';

/**
 * doc-5a: en las pantallas donde vivían los textos del correo (Certificados, Enviar al paciente, Facturación), el aviso
 * de que ahora se editan en Plantillas › Correos. Los textos de aquí quedan de respaldo mientras no haya uno publicado.
 */
/** `texto`: lo que se dice antes del enlace (doc-5b: donde el texto ya no se edita aquí). */
export function EnlaceCorreos({ correo, texto = 'Con un correo publicado en Plantillas › Correos sale ese; estos textos quedan de respaldo.' }: { correo: ClaveCorreo; texto?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      <span>{texto}</span>
      <Link className="ck-btn ck-btn--ghost" to={`/plantillas?pestana=correos&correo=${correo}`}>
        <Icono n="mail" /> Editar en Plantillas › Correos
      </Link>
    </div>
  );
}
