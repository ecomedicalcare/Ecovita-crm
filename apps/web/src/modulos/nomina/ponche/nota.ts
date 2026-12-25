import { confirmar } from '@/kit';

/** Rechazar una corrección pide la razón (pon-2a): la persona la ve en «Mis correcciones». */
export async function pedirNota(nombre: string): Promise<string | null> {
  const r = await confirmar({
    title: `¿Rechazar la corrección de ${nombre}?`, icon: 'warning', input: 'textarea', inputLabel: 'Por qué se rechaza *',
    inputPlaceholder: 'La hora no coincide con la cámara de la entrada', confirmButtonText: 'Rechazar',
    inputValidator: (v) => (v.trim().length < 3 ? 'Escribe por qué se rechaza.' : null),
  });
  return r.isConfirmed ? String(r.value ?? '').trim() : null;
}
