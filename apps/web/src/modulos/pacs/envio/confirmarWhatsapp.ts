import type { RespEnvioPacs } from '@ecovita/shared';
import { confirmar, toast } from '@/kit';
import * as papi from '../api';

/**
 * pacs-e1 (PAC-17): sin la API, se abrió WhatsApp con el mensaje listo, pero eso no prueba que se mandó. Se pregunta y,
 * solo con «Sí, lo envié», se registra la entrega; si no, el estudio sigue sin entregar por WhatsApp.
 */
export async function confirmarWhatsapp(c: RespEnvioPacs['confirmarWhatsapp']) {
  if (!c) return;
  const r = await confirmar({ icon: 'question', title: '¿Lo enviaste por WhatsApp?', text: 'Se abrió WhatsApp con el mensaje y el enlace listos. Confirma cuando lo hayas enviado para marcarlo como entregado.',
    confirmButtonText: 'Sí, lo envié', cancelButtonText: 'Todavía no' });
  if (!r.isConfirmed) { toast('info', 'No se marcó la entrega por WhatsApp. Puedes enviarlo otra vez cuando quieras.'); return; }
  try { await papi.enviar('whatsapp_enviado', c); toast('ok', 'Entrega por WhatsApp registrada.'); }
  catch (e) { toast('error', e instanceof Error ? e.message : String(e)); }
}
