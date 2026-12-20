# PRD · Qué construimos (Ecognia)

> Léelo antes de tocar el código. Lo que no esté aquí ni en la ficha del módulo (`docs/modulos/<clave>.md`) no se
> construye sin preguntarle a Carlos. Creado el 20-dic-2026 a partir de lo que ya existe; la fuente viva del avance es
> `docs/traspaso.md` §6.

## En una frase
**Ecognia** ayuda a **una clínica de diagnóstico y consulta de República Dominicana** a **llevar en un solo lugar la
agenda, el expediente, las imágenes (PACS), los documentos clínicos, la facturación con e-CF y la nómina** sin el CRM
PHP viejo, lento y difícil de mantener. A futuro se venderá como CRM (SaaS multiempresa).

## El problema
- **Hoy:** el CRM ECOMEDICC en PHP + MySQL (congelado desde el 7-dic-2026) no se puede mantener ni crecer: cada
  pantalla con su estilo, sin pruebas, sin permisos finos y sin e-CF moderno.
- **Lo que cuesta:** tiempo de recepción y médicos, errores en facturas y documentos, riesgo con datos de pacientes
  (Ley 172-13) y dependencia de un sistema que nadie puede tocar.

## Para quién
| Usuario | Qué quiere conseguir | Qué le frena hoy |
|---|---|---|
| Recepción | Citas, cobro y entrega de resultados rápido | Pasos repetidos, pantallas lentas |
| Médico / radiólogo | Atender, informar y firmar en un solo lugar | Informes y documentos dispersos |
| Caja y contabilidad | Cobrar, cuadrar caja, NCF/e-CF y asientos correctos | Cálculos a mano, reportes sueltos |
| Recursos humanos | Nómina, ponche, honorarios y declaraciones | Hojas de cálculo |
| Administrador / superadmin | Permisos, configuración y control | Permisos gruesos, sin bitácora |
| Paciente (público) | Reservar en línea, ver y validar sus documentos | Llamar o ir en persona |

## Qué hace hoy (46 módulos en `apps/web/src/modulos`)
Estado detallado y «está bien hecho si» de cada uno en `docs/modulos/README.md` y su ficha.
- **Clínico:** Agenda y Tareas, Pacientes, Historia clínica, Recetas y Órdenes (docmed), Certificados, Notas,
  Médico-legales, Plantillas, Vademécum, Evaluaciones, Reporte de salud, Empresas (salud ocupacional).
- **Imágenes:** PACS (estudio, collage, informe con firma y versiones, envío completo, portal).
- **Finanzas:** POS, Ventas, Compras, Tesorería, Contabilidad, Gasto Express, Inventario, Ítems, Seguros, e-CF DGII.
- **Personas:** Nómina, Ponche, Honorarios y «Mis honorarios», Médicos, Usuarios, Perfil, Contactos.
- **Público:** reserva en línea, «Mi cita», `/validar/:codigo`, portal del paciente con número + clave + nacimiento.
- **Plataforma:** Inicio, Apps, Reportes, Configuración, Kit, Ayuda, Base de datos, Migración (solo la ficha del paciente).

## Qué NO hace (todavía)
- No porta nada del CRM PHP: lo que falte se diseña desde cero (Carlos, 7-dic).
- Asistente de IA (Eco), Communication Hub y email marketing: al final (`docs/planes.md`).
- Llaves de acceso, Google y Microsoft en el login (login-3, `docs/plan-acceso.md`).
- Consulta de cédula en la JCE: espera el convenio (`docs/plan-jce.md`).
- SaaS multiempresa abierto al público (acc-2, espera el lanzamiento).

## Cómo sabremos que funciona
- Los recorridos críticos de `docs/TESTING.md` en verde en el CI en cada PR.
- Carlos aprueba cada módulo como «completo» (estilo, botones, lógica, impresos, exportaciones y correos).
- Ningún botón abre el CRM viejo (`e2e/flujos/11-corte.spec.ts`).

## Límites
- **Plataforma:** web responsive de 240 a 1440 px (celular como app, tablet y escritorio), claro y oscuro.
- **Hosting:** SmarterASP (IIS + iisnode), un solo sitio para API y web (`docs/DEPLOYMENT.md`).
- **Plazo:** sin fecha de lanzamiento (Carlos, 19-dic: «aún hay que corregir muchos errores internos»). Corte de datos
  limpio (lim-2) el 30-dic-2026 con respaldo y confirmación escrita.

## Dudas abiertas
- Fecha de lanzamiento y de corte definitivo del CRM PHP.
- Modelo de precios y planes del SaaS.
- Métrica con cifra del éxito (ver «Qué falta por reforzar»).

## Qué falta por reforzar
1. **Métricas con cifra:** no hay ninguna medida de negocio escrita (ej.: «el 80 % de las citas se agendan en menos de
   1 min», «0 facturas con NCF repetido»). Proponer 3–5 a Carlos.
2. **Criterios «está bien hecho si» por función:** viven repartidos en 46 fichas; falta un resumen por módulo aquí.
3. **Usuarios secundarios del SaaS** (otras clínicas) sin describir.
