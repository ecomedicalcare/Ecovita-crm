import type { Paso } from './tipos.js';

/** Configuración, usuarios, perfil y ayuda. */
export const SISTEMA = {
  configuracion: [
    ['input:Buscar un ajuste', 'Buscar un ajuste', 'Escribe lo que quieres cambiar y te lleva directo.'],
    ['section:Puesta a punto', 'Puesta a punto', 'Lo que falta para que el centro quede listo.'],
    ['a:Mi empresa', 'Mi empresa', 'Datos, logos, firma y sello, horarios y feriados.'],
    ['a:Documentos clínicos', 'Documentos clínicos', 'Los ajustes de cada documento médico.'],
    ['a:Seguridad y accesos', 'Seguridad y accesos', 'Las reglas de acceso, los permisos por rol y la bitácora.'],
    ['a:Finanzas', 'Finanzas', 'Impuestos, comprobantes, caja y facturación electrónica.'],
    ['a:Centro de comunicaciones', 'Comunicaciones', 'El correo, el WhatsApp y los avisos a los pacientes.'],
  ],
  usuarios: [
    ['button:Nuevo usuario', 'Nuevo usuario', 'Crea la cuenta de alguien del equipo.'],
    ['tablist:Secciones de Gestión de usuarios', 'Las secciones', 'Los usuarios, las solicitudes de acceso, los permisos por defecto y los paneles de cada perfil.'],
    ['input:Buscar usuarios', 'Buscar', 'Encuentra a una persona.'],
    ['button:Permisos', 'Permisos', 'Decide qué puede ver y hacer cada quien.'],
  ],
  perfil: [
    ['tablist:Secciones de tu perfil', 'Las secciones', 'Tus datos, tu seguridad y tu actividad. En Seguridad cambias la contraseña y activas la verificación en dos pasos.'],
    ['h3:Datos de la cuenta', 'Tu cuenta', 'Tus datos. Con Editar los cambias.'],
  ],
  ayuda: [
    ['input:Buscar en la ayuda', 'Buscar', 'Escribe tu duda.'],
    ['tablist:Secciones de la ayuda', 'Las secciones', 'Preguntas frecuentes, atajos de teclado, novedades y contacto.'],
    ['section:Tus módulos', 'Tus módulos', 'Para qué sirve cada módulo que puedes usar.'],
  ],
} satisfies Record<string, readonly Paso[]>;
