import { useEffect, useState } from 'react';
import { Boton, Campo, Modal, toast } from '@/kit';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/**
 * pacs-d3 (Carlos 22-dic-2026, como su otro sistema): vincular el mini PC con un código de 10 minutos y de un solo uso.
 * El instalador del puente lo pide y lo canjea por su clave; nadie tiene que copiar la clave larga.
 */
export function ModalCodigo({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const [nombre, setNombre] = useState('Clínica principal'), [cod, setCod] = useState<{ codigo: string; vence: string } | null>(null);
  const [ocupado, setOcupado] = useState(false), [ahora, setAhora] = useState(Date.now());
  useEffect(() => { if (!cod) return; const t = window.setInterval(() => setAhora(Date.now()), 1000); return () => window.clearInterval(t); }, [cod]);
  const quedan = cod ? Math.max(0, Math.round((new Date(cod.vence).getTime() - ahora) / 1000)) : 0;
  const cerrar = () => { setCod(null); invalidar('/api/pacs/puente_listar'); onCerrar(); };
  const generar = async () => {
    setOcupado(true);
    try { const r = await api<{ codigo: string; vence: string }>('/api/pacs/puente_codigo', { method: 'POST', body: JSON.stringify({ nombre }) }); setCod(r); setAhora(Date.now()); }
    catch (x) { toast('error', (x as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={abierto} onCerrar={cerrar} icono="link" titulo="Vincular el mini PC" tamano="sm"
      pie={cod ? <Boton variante="primary" icono="check" onClick={cerrar}>Listo</Boton>
        : <Boton variante="primary" icono="link" ocupado={ocupado} disabled={nombre.trim().length < 3} onClick={() => void generar()}>Generar código</Boton>}>
      {cod ? (
        <div className="grid gap-4 text-center">
          <p className="m-0">Escríbelo en el instalador del mini PC (<span className="font-mono">instalar.ps1</span>). Vale una sola vez.</p>
          <code className="block rounded-md border border-border bg-muted p-4 font-mono text-2xl font-semibold tracking-widest select-all">{cod.codigo}</code>
          <p className={quedan ? 'm-0 text-sm text-muted-foreground' : 'm-0 text-sm text-destructive'} aria-live="polite">
            {quedan ? `Vence en ${Math.floor(quedan / 60)}:${String(quedan % 60).padStart(2, '0')}` : 'Venció: genera otro.'}</p>
        </div>
      ) : (
        <div className="grid gap-4">
          <Campo etiqueta="Nombre del puente" obligatorio value={nombre} maxLength={60} onChange={(e) => setNombre(e.target.value)} ayuda="Por ejemplo, el lugar donde está el mini PC." />
          <p className="m-0 text-sm text-muted-foreground">El código vale 10 minutos y una sola vez. El puente queda con su propia clave, que vence en 12 meses y se revoca aquí.</p>
        </div>
      )}
    </Modal>
  );
}
