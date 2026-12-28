# Auditoría de modales, formularios, velocidad y seguridad de Ecognia · 27-dic-2026

Pedida por Carlos el 27-dic («Si hazlo y empieza de una vez»), con dos bloques de seguridad que sumó el mismo día: inyección en la llave de caché, lo que se saca con F12, y login, telón y selector de empresa. Solo se reporta: no se cambió código. Anexo con todos los hallazgos: `2026-12-27-modales-velocidad-seguridad-anexo.md`.

- **Cómo:** Ecognia en local con datos ficticios (usuario e2e y usuarios ficticios de prueba), Playwright de 390 a 1366 px, claro y oscuro, CPU normal y 4×, Slow 4G, 1.000 y 10.000 pacientes ficticios, 60.000 en una transacción con `ROLLBACK`, y pruebas de carga de 1 a 200 conexiones. **Nunca contra producción.**
- **Auditores (7):** componentes (modales), accesibilidad, formularios, latencia, rendimiento y dos de seguridad.
- **Hallazgos:** 103 reportados → **~94 distintos** (3 Críticos, 33 Importantes, 58 Mejoras).
- **Ojo:** el equipo de prueba no tiene GPU y la CPU era compartida: los ms absolutos salen inflados; valen el orden de magnitud y las comparaciones.

## Actualización (27-dic, noche)

- La **tanda S1** (PR 622) ya arregla LAT-001 (bcrypt en hilos aparte), LAT-002 (pool de 10), LAT-003, LAT-009, SEG-L-001/002/003/005/011, SEG-C-001/002/004/008/012/014 y FRM-006.
- **SEG-C-003 no era explotable**: probado con Orthanc en local, Orthanc ya bloqueaba esas búsquedas. Baja a Mejora; con eso los Críticos quedan en 2 y S1 sube de 70 a 79 y el general de 61 a 62.
- **Prueba con 1.000 usuarios y plan para soportarlos:** `docs/plan-capacidad.md`.

## Resumen

1. **Puntaje general: 61/100.**
2. **Lo más grave:** (a) cada login congela la API entera ~0,4 s, así que con 3 personas entrando a la vez cualquier pantalla pasa de 6 ms a 0,6–1 s; (b) la base atiende con solo 4 conexiones y la Agenda pide 8 cosas a la vez: con 10 usuarios el 95 % del tiempo es espera; (c) en el visor PACS en la nube, las búsquedas de series e instancias podrían pasar sin clave (sin probar: hay que cerrarlo antes de abrir el túnel).
3. **Modales:** bien hechos en lo básico (foco atrapado y devuelto, Esc, modal sobre modal, hoja desde abajo en el celular, axe sin errores). El problema es uno solo y muy repetido: **110 de 146 modales con campos se cierran con Esc o tocando fuera y se pierde lo escrito** sin preguntar.
4. **Formularios:** casi nunca hay doble envío (91 % protegido). Fallan la validación (el botón Guardar queda gris sin decir qué falta), las reglas distintas entre pantalla y API (la API acepta una cédula «abc-123»), el teclado del celular y el borrador automático en formularios largos.
5. **Velocidad:** el servidor responde en 5–80 ms con un usuario; lo lento es el navegador. Cada toque tarda 180–700 ms porque el navegador recalcula 1,15 MB de CSS viejo, y en un celular modesto con red lenta un módulo tarda 8–10 s en verse. El JSON de la API viaja sin comprimir y la precarga baja 6,4 MB de pantallas en cualquier red.
6. **Llave de caché (lo de Nginx):** Ecognia no usa Nginx (IIS en SmarterASP; el visor usará Caddy detrás de Cloudflare) y no hay llaves armadas sin separador. Sí hay dos puertas parecidas: un archivo de `/assets/` que no existe devuelve la página con caché de un año (un CDN la guardaría y dejaría el CRM en blanco para todos), y el Caddy del visor arma una cabecera pegando valores que manda el visitante.
7. **F12:** no se puede impedir que alguien vea lo que su navegador recibe; ocultar el código no protege. Lo que importa está bien: sin claves ni mapas de código en la web, el token solo en memoria, la sesión en cookie que JavaScript no lee, errores sin detalles y 403 a quien no tiene permiso. Falta mandar menos datos (la lista de pacientes lleva cédula completa, sangre y alertas; el marco da contadores de todo a cualquiera).
8. **Login, telón y empresa:** la base es sólida (mismo mensaje y tiempo para usuario inexistente, bcrypt, tokens rotados, OIDC completo, el telón no deja ver datos). Lo urgente: una página ajena puede iniciar sesión por la víctima con la cuenta del atacante (login CSRF); la IP se puede falsificar y se evade el freno; si falla «Cerrar sesión» la pantalla dice cerrada y la sesión sigue; cualquiera puede bloquear cualquier cuenta; la inactividad nunca cierra la sesión; y entrar con Google se salta el 2FA en roles no admin. El selector de empresa hoy es solo visual (hay una sola empresa): antes del multiempresa hay que atar los datos a la empresa.

## Puntajes por área

Empiezan en 100: −10 por Crítico, −3 por Importante, −1 por Mejora. Un hallazgo repetido entre auditores resta solo en su área principal.

| Área | Crít. | Imp. | Mej. | Puntaje |
|---|---|---|---|---|
| A. Modales, hojas y avisos (`CMP`, `ACC`) | 0 | 6 | 6 | **76** |
| B. Formularios (`FRM`, `ACC`) | 0 | 11 | 8 | **59** |
| C. Velocidad real (`LAT`, `REN`) | 2 | 11 | 16 | **31** |
| S1. Llave de caché y F12 (`SEG-C`) | 1 | 3 | 11 | **70** |
| S2. Login, telón, empresa y sesión (`SEG-L`) | 0 | 7 | 12 | **67** |
| **General (promedio)** | | | | **61** |

## Críticos

| ID | Qué pasa | Arreglo |
|---|---|---|
| LAT-001 | `bcryptjs` calcula la clave en el hilo único de Node (376 ms): mientras alguien entra, nadie más recibe respuesta. 3 logins a la vez: lectura de 6 ms → 606 ms (p50), 1.059 (p95). | bcrypt nativo (mismo costo 12 y mismas claves guardadas). S |
| LAT-002 | Pool de 4 conexiones a PostgreSQL; la Agenda dispara 8 peticiones. 10 usuarios: 533 ms y 95 % de espera; 50 usuarios: 2,8 s. | Subir a 10–20 según PgBouncer de SmarterASP y medir la espera. S |
| SEG-C-003 | Visor PACS en la nube: `UncheckedLevels` de Orthanc y Caddy dejan pasar `/dicom-web/series` e `/instances`. **Actualización: probado con Orthanc en la tanda S1, no es explotable (Orthanc ya lo bloqueaba); queda como Mejora y el Caddy se acotó igual.** | En Caddy, solo `/dicom-web/studies/{UID}/…`. S |

## Importantes, por bloque

**A. Modales:** CMP-001 el `Modal` del kit pierde lo escrito si el módulo no lo protege (arreglo en el kit, una vez para todos); CMP-003 `Panel` sin protección (asistente médico-legal); CMP-004 ventana de atajos hecha a mano (el foco se escapa); CMP-005/ACC-009 visor de `/validar` a mano; ACC-001 la confirmación no se lee con lector de pantalla; ACC-002 la confirmación no enfoca «Cancelar» (se pierde la protección en lo destructivo).

**B. Formularios:** FRM-001 la API de Pacientes acepta cualquier cédula y teléfono; FRM-002 95 de 128 modales no preguntan al cerrar (= CMP-001); FRM-003 «Guardar» gris sin decir qué falta (Compras con 5 condiciones); FRM-004 Contactos con reglas distintas en pantalla y API; FRM-005 RNC aceptado solo por largo en Compras y Gasto Express; FRM-006 «Firmar y guardar» médico-legal se puede pulsar dos veces; FRM-007 alta de paciente avisa solo con un toast; FRM-008 sin borrador en formularios largos administrativos; FRM-009 mensajes vagos y un teléfono «((((((((((» válido; FRM-010 teclado del celular sin `inputMode`/`autoComplete`; ACC-006 chips de Tareas sin foco visible.

**C. Velocidad:** LAT-003 una consulta puede ocupar una de las 4 conexiones 2 min; LAT-004/REN-307 los conteos de Pacientes crecen con la tabla (3 s por tecla con 100.000); LAT-005 la Agenda hace 10 peticiones; LAT-006/REN-306 JSON sin comprimir (4–6× más pesado); LAT-007 el telón se espera en vez de precargar mientras corre (1,7–2,4 s sin hacer nada); LAT-018 ningún guardado es optimista; REN-301 CSS viejo (1,15 MB) que hace lento cada toque; REN-302 animaciones de fondo que no paran; REN-303 celular modesto 8–10 s; REN-304 435 íconos en el arranque; REN-305 precarga de 6,4 MB en cualquier red.

**S1. Caché y F12:** SEG-C-001 `/assets/` inexistente → página con caché de un año (DoS por CDN); SEG-C-002 la API no dice «no guardar» por defecto (login y refresh con el token incluidos); SEG-C-004 Caddy del visor pega cabeceras del visitante (el patrón que describió Carlos) y no dice «no guardar».

**S2. Login y sesión:** SEG-L-001 IP falsificable; SEG-L-002 login CSRF; SEG-L-003 logout que falla deja la sesión viva; SEG-L-004 bloqueo de cualquier cuenta por un anónimo; SEG-L-005 «Recuperar clave» delata si el usuario existe; SEG-L-007 la inactividad nunca cierra la sesión; SEG-L-011 Google/Microsoft se salta el 2FA (decisión A3).

## Lo que está bien

Foco atrapado y devuelto en todos los modales del kit; Esc y modal sobre modal correctos; hoja desde abajo con el botón visible también con el teclado abierto; avisos que no tapan nada y se leen con lector; axe sin errores en 15 modales × 3 modos; doble envío bloqueado en el 91 %; todas las listas paginan en el servidor; letra del sistema (0 B de fuentes); assets con caché de un año e `immutable`; sin peticiones duplicadas; sin mapas de código ni secretos en la web; token en memoria y refresh en cookie `HttpOnly; Strict`; JWT sin `alg:none`; refresh rotado que detecta robo; OIDC con state, nonce y PKCE; el telón no muestra datos sin sesión; al salir se vacía la caché.

## Tandas propuestas

Todas entran en la aprobación permanente salvo las decisiones de abajo. Primero seguridad y velocidad del servidor, porque son pequeñas y de mucho efecto.

- **S1 (seguridad y servidor, todo S):** SEG-L-002, SEG-L-001, SEG-L-003, SEG-L-005, SEG-C-001, SEG-C-002 (+SEG-L-015, SEG-C-007), SEG-C-003 y SEG-C-004 (antes de abrir el túnel del visor), SEG-C-008, SEG-C-012/SEG-L-014, LAT-001, LAT-002, LAT-003, LAT-006, LAT-009, FRM-006, SEG-C-014.
- **S2 (kit de modales y formularios):** CMP-001 y CMP-003 (protección de lo escrito en el kit), CMP-004, CMP-006, CMP-007, CMP-008, ACC-001, ACC-002, ACC-003, ACC-006, ACC-008, FRM-009, FRM-010 (en `Campo`), FRM-011, FRM-012, FRM-016.
- **S3 (velocidad en la web, S):** LAT-007, LAT-008, LAT-017, REN-305, REN-308, REN-310, LAT-010, LAT-011, LAT-012, LAT-015, LAT-016. **Hecha el 28-dic** (LAT-011, LAT-012 y LAT-015 los cerró antes cap-2; LAT-019 sale con REN-305).
- **M1 (formularios por módulo):** FRM-001, FRM-003/ACC-004, FRM-004, FRM-005, FRM-007, FRM-013, FRM-015, ACC-010, CMP-005.
- **M2 (sesión):** SEG-L-004, SEG-L-007, SEG-L-008, SEG-L-009, SEG-L-010, SEG-L-012, SEG-L-013, SEG-L-016, SEG-L-017/REN-309, SEG-L-018, SEG-L-020, SEG-C-005, SEG-C-006, SEG-C-009, SEG-C-011, SEG-C-013, SEG-C-015.
- **M3 (velocidad en servidor y pantallas):** LAT-004/REN-307, LAT-005, LAT-013, LAT-014, LAT-018, REN-302, REN-312.
- **L:** REN-301 (con las rondas `twm-*`), REN-303, REN-304, REN-311, FRM-008, SEG-L-019 (antes del multiempresa).

## Decisiones de Carlos

1. **SEG-L-011:** ¿pedir el código 2FA también a quien entra con Google o Microsoft (hoy solo admin y superadmin, decisión A3)? Recomendado: sí, a todo el que tenga el 2FA activo.
2. **SEG-C-010:** ¿mostrar la cédula enmascarada en la lista de pacientes (completa en la ficha)? Recomendado: sí.

## Para confirmar en producción (no se puede desde aquí)

Si llega `X-Forwarded-For` y con qué valor (SEG-L-001); que `COOKIE_SECURE=true` y `APP_URL` en https; que haya claves del captcha; cuántos procesos corre iisnode; si IIS ya comprime el JSON (LAT-006); y el tamaño de pool que admite PgBouncer (LAT-002).
