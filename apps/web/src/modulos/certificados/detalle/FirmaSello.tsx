import { useState } from 'react';
import type { CertDetalle } from '@ecovita/shared';
import { Boton, Icono, Interruptor, Tarjeta, toast } from '@/kit';
import { enviar } from '../api';
import { CAJA, CAJA_TIT } from '../clases';

/**
 * Firma y sello del médico en el PDF de este certificado (pedido de Carlos, 22-nov-2026): como en los demás módulos, se
 * apagan o encienden aquí y el PDF sale así al abrirlo; no hace falta editar ni guardar el certificado.
 */
export function FirmaSello({ c, editar }: { c: CertDetalle; editar: boolean }) {
  const [ocupado, setOcupado] = useState(false);
  const cambiar = async (d: { firma?: boolean; sello?: boolean; restablecer?: boolean }) => {
    setOcupado(true);
    try { const r = await enviar<{ msg: string }>('firma_sello', { cert_id: c.id, ...d }); toast('ok', r.msg); }
    catch (e) { toast('error', (e as Error).message || 'No se pudo cambiar'); } finally { setOcupado(false); }
  };
  const p = c.pdf, bloq = !editar || ocupado;
  return (
    <Tarjeta como="section" clase={CAJA}>
      <h2 className={CAJA_TIT}><Icono n="signature" /> Firma y sello en el PDF</h2>
      <div className="flex flex-col gap-4">
        <Interruptor checked={p.firma} disabled={bloq} onChange={(e) => void cambiar({ firma: e.target.checked })}
          etiqueta={<span className="flex flex-col leading-tight [&>b]:text-sm [&>small]:text-xs [&>small]:font-medium [&>small]:text-muted-foreground"><b>Firma del médico</b><small>{p.hay_firma ? (p.firma ? 'Sale en el PDF' : 'Oculta') : 'El médico no tiene firma cargada'}</small></span>} />
        <Interruptor checked={p.sello} disabled={bloq} onChange={(e) => void cambiar({ sello: e.target.checked })}
          etiqueta={<span className="flex flex-col leading-tight [&>b]:text-sm [&>small]:text-xs [&>small]:font-medium [&>small]:text-muted-foreground"><b>Sello del médico</b><small>{p.hay_sello ? (p.sello ? 'Sale en el PDF' : 'Oculto') : 'El médico no tiene sello cargado'}</small></span>} />
      </div>
      <p className="m-0 flex items-start gap-2 text-xs text-muted-foreground [&>svg]:mt-0.5 [&>svg]:size-3.5 [&>svg]:flex-none"><Icono n="info" /> {p.propio ? 'Ajustado solo para este certificado.' : 'Como está en Configuraciones.'} El cambio se ve al abrir el PDF.</p>
      {p.propio && editar && <Boton variante="ghost" tamano="sm" icono="rotate-ccw" disabled={ocupado} onClick={() => void cambiar({ restablecer: true })}>Usar lo de Configuraciones</Boton>}
    </Tarjeta>
  );
}
