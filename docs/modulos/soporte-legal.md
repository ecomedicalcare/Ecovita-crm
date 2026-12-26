# Ficha · Soporte y Legal (sl, docs/plan-soporte-legal.md)

Carlos (29-nov-2026): «procede con el plan de soporte, legal, privacidad y ayuda, que aún consulta el CRM viejo».
Decisiones del §5 tomadas con la propuesta por defecto hasta que Carlos diga otra cosa:
1. Responsable: la empresa de Mi empresa, con su RNC.
2. Contacto de privacidad: el ajuste `clinic_privacidad_email` (si está vacío, el correo de la clínica).
3. Nada nuevo se publica sin el abogado: se publica el texto del CRM **mejorado** (versión 2026.11).
4. Plazos: expediente según el MISPAS (lo confirma el abogado), facturas 10 años, bitácora 5 años.
5. Orden: sl-0 y sl-1 primero; sl-3 adelantado porque `privacidad.php` era lo que seguía abriendo el CRM.

## sl-0 · Marco legal y mapa de datos — hecha (agente `asesor-legal`, 29-nov)
- `docs/legal/marco-legal.md` (matriz norma → requisito → dónde lo cumple Ecognia → qué falta; preguntas A1–A12 para el
  abogado) y `docs/legal/mapa-datos.md` (datos por área, destinatarios, lo que sale del país, plazos; brechas H1–H11).
- **Cambia el plan:**
  - la norma de expedientes de 2003 está derogada: el expediente electrónico se conserva **indefinidamente** (reglamento
    MISPAS 2023); imágenes y análisis, 10 años como mínimo (la retención de PACS debe subir a 120 meses);
  - hay que **notificar al MISPAS** el uso del expediente electrónico y auditar el sistema cada año;
  - derechos: **5 días hábiles** para el acceso (art. 10) y 10 para rectificar o suprimir (art. 8);
  - no hay autoridad de control para clínicas; avisar una brecha es buena práctica, no obligación.
- **Riesgos altos para Carlos:**
  - sin consentimientos (H1, va con sl-4);
  - el estudio del paciente sale en los avisos por WhatsApp y SMS (H2);
  - las evaluaciones van a la empresa empleadora sin consentimiento (H3);
  - no hay bandeja de derechos (H8, sl-5);
  - la IA de PACS viene encendida de fábrica (H4).

 (`ayuda.php` → `/ayuda`) — hecha la paridad
- [x] Saludo con el nombre y buscador que filtra módulos, preguntas y atajos a la vez (tecla «/»).
- [x] Tus módulos: del menú real, solo los que permite el rol, con su descripción (`shared/ayuda.ts`).
- [x] Preguntas frecuentes (actualizadas a Ecognia: Communication Hub, Personalizar, privacidad).
- [x] Atajos: los fijos y los G + letra salen de `LETRAS_ATAJOS` (el mismo registro de la barra), con ⌘ en Mac.
- [x] Novedades de Ecognia (las del CRM eran de octubre).
- [x] Contacto: teléfono, WhatsApp, correo y dirección de la clínica (`/api/publico/clinica`) y «Reportar un problema»
      (copiar o enviar por correo con los datos técnicos, sin datos de pacientes).
- [x] El pie llega a cada pestaña con `#faq`, `#atajos`, `#novedades` y `#contacto`.
- [ ] sl-1b: preguntas editables en Configuraciones, «¿Te sirvió?», reporte como ticket en Tareas, novedades desde los PR.

## sl-3 · Centro legal (`privacidad.php` → `/privacidad` y `/legal`, públicas) — hecha la paridad
- [x] Cinco documentos con `PestanasGoo`: Aviso de privacidad, Protección de datos (derechos ARCO con plazo de 10 días
      hábiles y hábeas data), Términos de uso, Cookies y almacenamiento (las cookies reales de Ecognia) y Citas en línea.
- [x] Texto en `packages/shared/src/legal.ts` con **versión y fecha de vigencia** visibles; datos de la clínica como variables.
- [x] Mejoras frente al PHP: base legal de cada uso, ARS y DGII como destinatarios, proveedores fuera del país (Ley 172-13,
      art. 80), menores, promociones solo con consentimiento (Ley 310-14), tabla de plazos de conservación.
- [x] Logo por `/api/publico/logo` (des-2); sin peticiones al CRM.
- [ ] Revisión del abogado (L1–L6 de `docs/legal/marco-email-marketing.md` y lo que deje sl-0).
- [ ] sl-4: aceptación registrada y archivo de versiones anteriores; sl-5 derechos del titular; sl-6 registros y plazos.

## Probado (29-nov)
- `qa-responsive` en `/ayuda` (240–1440 px): todo se ajusta. `/privacidad` medida aparte en 240–1440, claro y oscuro: sin
  desbordes; muestra el RNC y los datos de la clínica; 0 peticiones a `ecomedicc.do`.
- Corregido en la prueba: la página pública no quitaba la pantalla de carga (faltaba `telonAbrir`).

## Parte B · Interfaz M0–M7 (26-dic-2026)
Módulo 13 de `docs/plan-ui-por-modulo.md` (los chicos), junto con Usuarios, Perfil, Contactos, Seguros, Reportes, Ayuda,
Certificación y la copia de pacientes.
- **M1:** sin hoja CSS propia ni clases `ck-*`; piezas del kit (Pagina, CabeceraPagina, Tabla, TarjetaCifra, Campo,
  Seleccion, Fecha, Insignia, Aviso, Chip, Vacio, Paginacion). Tokens en `estilos/tokens-finanzas.css`.
- **M2:** barras y mapas de calor con `GraficaBarras`/`MapaCalor` (2D·3D); rankings con `ListaBarras`.
- **M4:** usuarios sin salto (CLS 0,164 → 0,011); Mi perfil carga Seguridad y Actividad aparte; Certificación precarga.
- **M7:** guardian-espaciado aplicado (una acción principal, relleno igual, radios internos menores); pruebas
  `packages/shared/test/contactos-seguros.test.ts`, `seguros-redondeo.test.ts`, `apps/web/test/m13-reportes-perfil.test.ts`
  y `e2e/flujos/61-modulo13-pantallas.spec.ts`.
