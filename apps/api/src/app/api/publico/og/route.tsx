import { ImageResponse } from 'next/og';
import { comoDataUri } from '@/lib/imagenes';
import { clinicaPagina, DOCUMENTOS, textosPagina, type TipoPagina } from '@/modulos/marco/vistaPrevia';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/publico/og?t=reservar|mi-cita|validar&d=<documento>&v=<versión> — og-2. La imagen 1200 × 630 de la vista previa
 * del enlace: ícono y nombre de la clínica, su ciudad y teléfono, y la invitación. Fondo plano para quedar bajo 300 KB
 * (WhatsApp descarta en silencio las pesadas). Letra: la Noto Sans normal que trae next/og (sin negrita propia). `v` cambia con el logo o el nombre, así WhatsApp no usa la vieja.
 */
const TIPOS: TipoPagina[] = ['reservar', 'mi-cita', 'validar'];
const C = { fondo: '#f8fafc', tinta: '#0f172a', suave: '#475569', tenue: '#64748b', acento: '#0f766e', borde: '#e2e8f0' };

export async function GET(req: Request) {
  const s = new URL(req.url).searchParams, p = s.get('t') as TipoPagina;
  const t: TipoPagina = TIPOS.includes(p) ? p : 'reservar';
  const d = s.get('d') ?? '';
  const cl = await clinicaPagina(), x = textosPagina(t, d in DOCUMENTOS ? d : '');
  const logo = cl.logo ? await comoDataUri(cl.logo) : null;
  const inicial = cl.nombre.trim().charAt(0).toUpperCase() || 'E';
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '72px 88px', background: C.fondo, color: C.tinta, borderTop: `12px solid ${C.acento}` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 36 }}>
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} width={150} height={150} style={{ objectFit: 'contain', borderRadius: 32 }} alt="" />
          ) : (
            <div style={{ width: 150, height: 150, borderRadius: 32, background: C.acento, color: '#fff', fontSize: 84, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{inicial}</div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 820 }}>
            <div style={{ fontSize: 64, lineHeight: 1.1 }}>{cl.nombre}</div>
            {cl.detalle ? <div style={{ fontSize: 32, color: C.suave, marginTop: 10 }}>{cl.detalle}</div> : null}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {x.nombreDoc ? <div style={{ fontSize: 34, color: C.suave, marginBottom: 8 }}>{x.nombreDoc}</div> : null}
          <div style={{ fontSize: 60, color: C.acento }}>{x.frase}</div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', fontSize: 24, color: C.tenue }}>Con Ecognia</div>
      </div>
    ),
    { width: 1200, height: 630, headers: { 'Cache-Control': 'public, max-age=86400' } },
  );
}
