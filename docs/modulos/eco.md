# Eco, el asistente (`eco`)

Plan: `docs/plan-eco-gratis.md`. Sin IA de pago ni servicios externos.

| Parte | Archivo(s) |
|---|---|
| Tipos y esquemas | `packages/shared/src/eco.ts` |
| Entender la pregunta | `apps/api/src/modulos/eco/motor.ts`, `texto.ts`, `palabras.ts` (sinónimos), `fechas.ts` |
| Guía | `apps/api/src/modulos/eco/guia/` (`general`, `agenda`, `pacientes`, `ventas`); los temas «abrir un módulo» salen solos del menú |
| Datos | `datos.ts`: citas por día, próxima cita, primer espacio libre, pacientes |
| Respuesta y permisos | `responder.ts` |
| Lo que se guarda | `registro.ts`, tablas `sistema.eco_preguntas` y `sistema.eco_frases` (migración 153) |
| Administración | `admin.ts`; pantalla Configuraciones › Inteligencia › Asistente IA (solo superadministrador) |
| Rutas | `/api/eco/{inicio,preguntar,opinar}` (cualquier sesión) y `/api/eco/admin/{panel,ensenar,descartar,quitar}` |
| Chat | `apps/web/src/marco/eco/`; se baja al abrirlo |
| Pruebas | `apps/api/test/eco-1-motor.test.ts`, `e2e/flujos/54-eco.spec.ts` |

## Qué hace
- **Dónde se abre:** botón de la cabecera, menú de la cuenta (en el celular, dentro de un módulo) y Ctrl+K.
- **Contesta** con pasos, un botón que lleva a la pantalla y preguntas parecidas. Entiende faltas, sinónimos y fechas.
- **Datos en vivo:** cuántas citas hay, quién sigue, primer espacio libre y cuántos pacientes, según el permiso.
- **Aprende:** el superadministrador une una pregunta pendiente con su respuesta y Eco la contesta para todos.

## Agregar un tema
Añade un objeto en el archivo de `guia/` de su módulo: `id`, `titulo`, `permiso`, 6 o más `frases` como las diría la gente,
`texto`, `pasos` con el nombre exacto de los botones, `acciones` y `relacionadas`. La prueba comprueba que cada frase
encuentre su tema y no choque con otro.
