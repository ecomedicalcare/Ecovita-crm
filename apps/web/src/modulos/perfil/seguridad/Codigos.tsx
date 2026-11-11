import { Boton, toast } from '@/kit';

/**
 * Códigos de respaldo (se muestran UNA sola vez): copiar, descargar .txt y «Ya los guardé». Mismo texto que el CRM.
 */
export function Codigos({ codigos, usuario, onListo }: { codigos: string[]; usuario: string; onListo: () => void }) {
  const texto = `Códigos de respaldo · Ecognia · ${usuario}\nCada código sirve una sola vez.\n\n${codigos.join('\n')}\n`;
  const copiar = () =>
    navigator.clipboard
      ?.writeText(texto)
      .then(() => toast('ok', 'Copiados'))
      .catch(() => toast('error', 'No se pudieron copiar. Descárgalos.'));
  const descargar = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([texto], { type: 'text/plain;charset=utf-8' }));
    a.download = `codigos-respaldo-${usuario}.txt`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return (
    <div className="eco-pf-codigos">
      <p className="eco-pf-aviso is-ok">
        <span>
          Guarda estos códigos en un lugar seguro. Cada uno funciona <b>una sola vez</b> y no se volverán a mostrar.
        </span>
      </p>
      <div className="eco-pf-codigos__lista">
        {codigos.map((c) => (
          <code key={c}>{c}</code>
        ))}
      </div>
      <div className="eco-pf-pie">
        <Boton icono="copy" onClick={copiar}>Copiar</Boton>
        <Boton icono="download" onClick={descargar}>Descargar .txt</Boton>
        <Boton variante="primary" icono="circle-check" onClick={onListo}>Ya los guardé</Boton>
      </div>
    </div>
  );
}
