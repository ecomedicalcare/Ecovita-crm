import type { Paso } from './tipos.js';

/** Configuración, usuarios, perfil y ayuda. */
export const SISTEMA = {
  configuracion: [
    ['input:Buscar un ajuste', 'Buscar un ajuste', 'Escribe lo que quieres cambiar y te lleva directo.'],
    ['section:Puesta a punto', 'Puesta a punto', 'Esto es lo que falta para que el centro quede listo.'],
    ['a:Mi empresa', 'Mi empresa', 'Aquí van los datos del centro, sus logos, su firma y sello, sus horarios y sus feriados.'],
    ['a:Documentos clínicos', 'Documentos clínicos', 'Aquí ajustas cómo sale cada documento médico.'],
    ['a:Seguridad y accesos', 'Seguridad y accesos', 'Aquí cuidas quién entra: las reglas de acceso, los permisos por rol y la bitácora.'],
    ['a:Finanzas', 'Finanzas', 'Aquí se ajustan los impuestos, los comprobantes, la caja y la facturación electrónica.'],
    ['a:Centro de comunicaciones', 'Comunicaciones', 'Aquí se ajustan el correo, el WhatsApp y los avisos a los pacientes.'],
  ],
  usuarios: [
    ['button:Nuevo usuario', 'Nuevo usuario', 'Crea la cuenta de alguien del equipo.'],
    ['tablist:Secciones de Gestión de usuarios', 'Las secciones', 'Muévete entre los usuarios, las solicitudes de acceso, los permisos por defecto y los paneles de cada perfil.'],
    ['input:Buscar usuarios', 'Buscar', 'Escribe un nombre y te llevo a esa persona.'],
    ['button:Permisos', 'Permisos', 'Decide qué puede ver y hacer cada quien.'],
  ],
  perfil: [
    ['tablist:Secciones de tu perfil', 'Las secciones', 'Aquí tienes tus datos, tu seguridad y tu actividad. En Seguridad cambias la contraseña y activas la verificación en dos pasos.'],
    ['h3:Datos de la cuenta', 'Tu cuenta', 'Estos son tus datos. Si algo cambió, corrígelo con Editar.'],
  ],
  ayuda: [
    ['input:Buscar en la ayuda', 'Buscar', 'Escribe tu duda con tus palabras y te muestro la respuesta.'],
    ['tablist:Secciones de la ayuda', 'Las secciones', 'Aquí tienes las preguntas frecuentes, los atajos de teclado, las novedades y cómo contactarnos.'],
    ['section:Tus módulos', 'Tus módulos', 'Aquí te cuento para qué sirve cada módulo que puedes usar.'],
  ],
} satisfies Record<string, readonly Paso[]>;
