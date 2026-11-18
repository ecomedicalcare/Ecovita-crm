import { useEffect, useState } from 'react';
import { Boton, Modal, toast } from '@/kit';
import { mandarCorreo } from './acciones';

/** DocCorreo (documentos_legales.php · #dlgMail): el PDF va adjunto, no se envía ningún enlace. */
export function ModalCorreo({ doc, cerrar }: { doc: { id: number; email: string } | null; cerrar: () => void }) {
  const [email, setEmail] = useState(''), [enviando, setEnviando] = useState(false);
  useEffect(() => { if (doc) setEmail(doc.email || ''); }, [doc]);
  const enviar = async () => {
    if (!doc) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { toast('warn', 'Escribe un correo válido.'); return; }
    setEnviando(true);
    try { toast('ok', (await mandarCorreo(doc.id, email.trim())).msg || 'Correo enviado.'); cerrar(); }
    catch (e) { toast('error', (e as Error).message); } finally { setEnviando(false); }
  };
  return (
    <Modal abierto={!!doc} onCerrar={cerrar} titulo="Enviar por correo" subtitulo="El PDF va adjunto (no se envía ningún enlace)." icono="mail" tamano="sm" acento="#4f46e5"
      onSubmit={() => void enviar()}
      pie={<><Boton variante="ghost" onClick={cerrar}>Cancelar</Boton><Boton variante="primary" onClick={() => void enviar()} icono="send" ocupado={enviando} disabled={enviando}>Enviar</Boton></>}>
      <label className="ck-field"><span className="ck-label">Correo del destinatario</span>
        <input type="email" className="ck-input" data-autofocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="paciente@correo.com" autoComplete="off" /></label>
    </Modal>
  );
}
