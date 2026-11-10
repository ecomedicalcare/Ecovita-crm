import type { CSSProperties } from 'react';
import { AreaTexto, Entrada, GrupoGlow, Icono, IconoEmoji, Ilustracion } from '@/kit';

/** Muestra (kit-2): ilustraciones 3D, brillo que sigue al cursor, emoji → ícono y campos con validación en vivo. */
const TARJETA_GLOW: CSSProperties = {
  padding: '1.1rem',
  background: 'radial-gradient(180px circle at var(--mx, -200px) var(--my, -200px), rgba(13,148,136,.18), transparent 70%), var(--ck-card)',
};

export function MuestraModernos() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '1rem', marginTop: '1rem' }}>
      <section className="ck-card" style={{ padding: '1.1rem' }}>
        <div className="ck-sec__head">
          <span className="ck-sec__ico">
            <Icono n="image" />
          </span>
          <h2>Ilustraciones de estado vacío</h2>
        </div>
        <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ width: 160 }}>
            <Ilustracion nombre="empty-calendar" />
          </div>
          <div style={{ width: 160 }}>
            <Ilustracion nombre="empty-chart" />
          </div>
        </div>
      </section>

      <section className="ck-card" style={{ padding: '1.1rem' }}>
        <div className="ck-sec__head">
          <span className="ck-sec__ico">
            <Icono n="sparkles" />
          </span>
          <h2>Brillo que sigue al cursor y emojis</h2>
        </div>
        <GrupoGlow style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '.8rem' }}>
          {['✅ Completadas', '📋 Pendientes', '⚠️ Atrasadas', '🗑️ Papelera'].map((t) => (
            <div key={t} className="ck-card" style={TARJETA_GLOW}>
              <span style={{ display: 'inline-flex', gap: '.4rem', alignItems: 'center', fontWeight: 700 }}>
                <IconoEmoji e={t.split(' ')[0]!} /> {t.split(' ').slice(1).join(' ')}
              </span>
            </div>
          ))}
        </GrupoGlow>
        <p className="ck-hint" style={{ marginTop: '.6rem' }}>
          El brillo solo aparece con mouse (no en táctil). Los emojis de datos se cambian por el ícono del CRM.
        </p>
      </section>

      <section className="ck-card" style={{ padding: '1.1rem' }}>
        <div className="ck-sec__head">
          <span className="ck-sec__ico">
            <Icono n="circle-check" />
          </span>
          <h2>Validación en vivo (validaciones.js)</h2>
        </div>
        <div className="ck-grid">
          <div className="ck-field">
            <label className="ck-label">Correo</label>
            <Entrada type="email" name="email" placeholder="correo@ejemplo.com" />
          </div>
          <div className="ck-field">
            <label className="ck-label">Teléfono</label>
            <Entrada type="tel" name="telefono" placeholder="809-000-0000" />
          </div>
          <div className="ck-field ck-span-all">
            <label className="ck-label">Mensaje (máx. 120)</label>
            <AreaTexto maxLength={120} />
          </div>
        </div>
      </section>
    </div>
  );
}
