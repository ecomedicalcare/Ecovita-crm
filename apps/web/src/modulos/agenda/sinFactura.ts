import type { CitaAgenda } from '@ecovita/shared';
import { confirmar, toast } from '@/kit';
import { enviar } from './api';

/**
 * fin-13e · Urgencias sin factura (D1 y D2 de Carlos). Cuando la API responde «Factura primero» y la persona tiene
 * «Atender sin factura (urgencias)», se ofrece completar la cita con un motivo. Sus servicios quedan «Por facturar» en
 * Caja. «Es urgente» deja firmar el informe aunque falte la factura; sin urgencia se firma al facturar.
 */
const esc = (s: string) => s.replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]!);
const MIN = 10;

export async function atenderSinFactura(c: CitaAgenda, aviso: string): Promise<{ ok: true; msg: string } | null> {
  const x = await confirmar({
    title: 'Atender sin factura', icon: 'warning', input: 'textarea', inputLabel: 'Motivo (queda en la bitácora)',
    inputPlaceholder: 'Ej.: urgencia, el paciente paga al salir…', inputAttributes: { maxlength: '500' },
    html: `<b>${esc(c.nombre)}</b><br><small>${esc(aviso)}</small><br><small>Sus servicios quedan «Por facturar» en Caja hasta que se emita la factura. Si es urgente, el informe se puede firmar ya.</small>`,
    confirmButtonText: 'Atender sin factura', showDenyButton: true, denyButtonText: 'Es urgente', returnInputValueOnDeny: true,
    inputValidator: (v: string) => (String(v ?? '').trim().length < MIN ? `Escribe el motivo (al menos ${MIN} letras).` : undefined),
  });
  if (!x.isConfirmed && !x.isDenied) return null;
  const motivo = String(x.value ?? '').trim();
  if (motivo.length < MIN) { toast('warn', `Escribe el motivo (al menos ${MIN} letras) para atender sin factura.`); return null; }
  return enviar<{ ok: true; msg: string }>('estado', { id: c.id, estado: 'completada', sin_factura: { motivo, urgente: x.isDenied } });
}
