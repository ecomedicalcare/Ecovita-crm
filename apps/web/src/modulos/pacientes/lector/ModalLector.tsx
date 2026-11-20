import { useState } from 'react';
import type { LecturaDoc, TipoDocLector } from '@ecovita/shared';
import { Modal } from '@/kit';
import { LectorDocumento } from './LectorDocumento';

/** «Leer cédula o pasaporte» del formulario completo: el mismo lector del alta en 3 pasos, en un modal. */
export function ModalLector({ abierto, tipoInicial, onCerrar, onLeido }: {
  abierto: boolean;
  tipoInicial: TipoDocLector;
  onCerrar: () => void;
  onLeido: (l: LecturaDoc, tipo: TipoDocLector) => void;
}) {
  const [tipo, setTipo] = useState<TipoDocLector>(tipoInicial);
  const [vez, setVez] = useState(0); // al reabrir, el lector empieza de cero
  const cerrar = () => {
    setVez((v) => v + 1);
    onCerrar();
  };
  return (
    <Modal abierto={abierto} onCerrar={cerrar} titulo="Leer cédula o pasaporte" icono="scan-text" tamano="lg"
      subtitulo="Los datos leídos pasan al formulario para que los verifiques.">
      <LectorDocumento key={vez} tipo={tipo} onTipo={setTipo} onManual={cerrar}
        onLeido={(l) => { if (l) onLeido(l, tipo); cerrar(); }} />
    </Modal>
  );
}
