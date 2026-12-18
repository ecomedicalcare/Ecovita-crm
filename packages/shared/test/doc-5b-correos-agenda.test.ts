/** doc-5b · avisos de la Agenda y correo de Médico-legales como plantillas. Datos ficticios. */
import { describe, expect, it } from 'vitest';
import { CORREOS, SECCIONES_CORREO, TEXTO_CITA, correoDeHoy, correoTexto, datosDeVariables, defCorreo, dibujarCorreo } from '../src/index.js';

const marca = { clinica: 'Clínica de Ejemplo', logo: null, telefono: '809-000-0000', direccion: 'Calle Ficticia 1' };
const vars = { '{nombre}': 'Ana Ejemplo', '{estudio}': 'Consulta general', '{fecha}': 'lunes, 21 de diciembre de 2026', '{fecha_corta}': '21/12/2026', '{hora}': '9:30 AM',
  '{clinica}': 'Clínica de Ejemplo', '{enlace}': 'https://ejemplo.test/mi-cita/1', '{fecha_anterior}': 'viernes, 18 de diciembre de 2026', '{hora_anterior}': '3:00 PM' };

describe('doc-5b · correos de la Agenda y Médico-legales', () => {
  it('la Agenda tiene sus 6 avisos y Médico-legales el suyo, cada sección con su permiso', () => {
    expect(CORREOS.filter((c) => c.seccion === 'agenda').map((c) => c.clave)).toEqual(['confirmacion', 'recordatorio', 'cambio_cita', 'cancelacion', 'agradecimiento', 'no_show']);
    expect(defCorreo('medicolegal')?.seccion).toBe('legales');
    expect(SECCIONES_CORREO.agenda.permisos).toContain('puede_cfg_notificaciones');
    expect(SECCIONES_CORREO.legales.permisos).toEqual(['puede_gestionar_plantillas_doc']);
  });
  it('botón «Cambiar o cancelar mi cita» solo en confirmación, recordatorio y cambio de cita; WhatsApp solo donde sale hoy', () => {
    const con = CORREOS.filter((c) => c.seccion === 'agenda' && c.boton).map((c) => c.clave);
    expect(con).toEqual(['confirmacion', 'recordatorio', 'cambio_cita']);
    expect(CORREOS.filter((c) => c.seccion === 'agenda' && c.whatsapp !== false).map((c) => c.clave)).toEqual(['confirmacion', 'recordatorio', 'cambio_cita']);
    expect(defCorreo('no_show')?.sms).toBe(false);
  });
  it('el cambio de cita dice la fecha de antes y la nueva, con el botón al enlace del paciente', () => {
    const def = defCorreo('cambio_cita')!, t = TEXTO_CITA.cambio_cita!;
    const c = correoDeHoy(def, { asunto: t.asunto, cuerpo: `Hola, {nombre}:\n\n${t.cuerpo}`, whatsapp: t.sms!, sms: t.sms, adjunto: false });
    const d = dibujarCorreo(def, c, datosDeVariables(def, vars), { marca });
    expect(d.texto).toContain('Antes: viernes, 18 de diciembre de 2026 a las 3:00 PM');
    expect(d.texto).toContain('Ahora: lunes, 21 de diciembre de 2026 a las 9:30 AM');
    expect(d.html).toContain('<a href="https://ejemplo.test/mi-cita/1"');
    expect(d.html).toContain('Cambiar o cancelar mi cita');
    expect(d.sms).toBe('Hola Ana Ejemplo, su cita en Clínica de Ejemplo para Consulta general cambió al 21/12/2026 a las 9:30 AM.');
  });
  it('la cancelación no lleva botón ni WhatsApp aunque haya enlace', () => {
    const def = defCorreo('cancelacion')!;
    const c = correoDeHoy(def, { asunto: TEXTO_CITA.cancelacion!.asunto, cuerpo: 'Hola', whatsapp: 'no debe salir', sms: 'SMS', adjunto: true });
    expect(c.boton).toBe(false);
    expect(c.adjunto).toBe(false);
    expect(c.whatsapp).toEqual([]);
    const d = dibujarCorreo(def, { ...c, boton: true }, datosDeVariables(def, vars), { marca });
    expect(d.html).not.toContain('Cambiar o cancelar mi cita');
    expect(d.whatsapp).toBe('');
  });
  it('Médico-legales lleva el PDF siempre y sin WhatsApp', () => {
    const def = defCorreo('medicolegal')!;
    const c = correoDeHoy(def, { asunto: 'Su {documento} · {clinica}', cuerpo: 'Estimado(a) {paciente}:', whatsapp: 'x', adjunto: false });
    expect(c.adjunto).toBe(true);
    expect(c.whatsapp).toEqual([]);
    expect(correoTexto(c.asunto, datosDeVariables(def, { documento: 'Consentimiento informado', clinica: 'Clínica de Ejemplo' }))).toBe('Su Consentimiento informado · Clínica de Ejemplo');
  });
});
