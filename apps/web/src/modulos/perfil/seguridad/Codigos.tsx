import { Aviso } from '@/components/ecognia/Bloques';
import { Boton, toast } from '@/kit';
import { PIE } from '../piezas';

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
    <div className="grid gap-4">
      <Aviso tono="ok">
        Guarda estos códigos en un lugar seguro. Cada uno funciona <b>una sola vez</b> y no se volverán a mostrar.
      </Aviso>
      <div className="grid grid-cols-2 gap-2">
        {codigos.map((c) => (
          <code key={c} className="rounded-lg border border-dashed border-border p-2 text-center font-mono text-sm font-bold tracking-wider text-foreground">{c}</code>
        ))}
      </div>
      <div className={PIE}>
        <Boton icono="copy" onClick={copiar}>Copiar</Boton>
        <Boton icono="download" onClick={descargar}>Descargar .txt</Boton>
        <Boton variante="primary" icono="circle-check" onClick={onListo}>Ya los guardé</Boton>
      </div>
    </div>
  );
}
