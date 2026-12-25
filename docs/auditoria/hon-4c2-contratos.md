# hon-4c2 · Contratos web ↔ API ↔ shared de Nómina (auditor-contratos, 18-dic-2026)

Alcance: Nómina completa (núcleo, honorarios, ponche, Mis honorarios, Ponchar, kiosco y Configuraciones › Nómina).
**Resultado:** 0 críticos, 4 importantes, 8 mejoras. Todas las llamadas de la web tienen ruta y acción con el mismo
método (Nómina 84, Honorarios 33, Ponche 25, Mis honorarios 9, Ponchar 4, Kiosco 3). Todas las exportaciones e
impresiones quedan en la bitácora. Prueba con la API local: 38 lecturas responden; la base e2e casi vacía limita la
revisión de tipos con datos.

| ID | Sev. | Qué pasa | Dónde | Arreglo |
|---|---|---|---|---|
| CON-hon4c2-001 | Importante | Ponche › Marcas: «Dar por buena» y «Ver la foto» visibles sin `puede_gestionar_ponche` → 403 | web `nomina/ponche/Marcas.tsx:50-51`; API `ponche/ajustes.ts:66`, `ponche/hoy.ts:75`; shared `nomina-marcas.ts:118` | `editar` en `ListaMarcas` y condicionar los botones |
| CON-hon4c2-002 | Importante | Anular una liquidación de honorarios **aprobada** visible sin `puede_aprobar_nomina` → 403 | web `honorarios/DetalleLiq.tsx:65,75`; API `honorarios/liq-escribir.ts:134-138` | `aprueba` en `DetalleLiqHonorario` |
| CON-hon4c2-003 | Importante | «Enviar el comprobante de pago» visible sin gestionar ni `puede_pagar_nomina` → 403 | web `DetalleLiq.tsx:57,72`; API `honorarios/liq-envio.ts:42-43` | `paga` en el detalle |
| CON-hon4c2-004 | Importante | Configuraciones › Nómina › Honorarios se abre con `puede_ver_nomina`, la API pide `puede_ver_honorarios` → 403 adentro | API `configuracion/comun.ts:25`; web `ConfigNomina.tsx:43`, `CfgHonorarios.tsx:14` | `nomina_honorarios` → `puede_ver_honorarios` |
| CON-hon4c2-005 | Mejora | Invalidación entre módulos: pagar honorarios no refresca IR-17 ni Mis honorarios; ponche no refresca Ponchar; novedades no refrescan Ponche | web `honorarios/api.ts:12-15`, `ponche/api.ts:12-15`, `nomina/api.ts:36-40` | Agregar los prefijos a `invalidar()` |
| CON-hon4c2-006 | Mejora | `enviar-volantes` con esquema local de la API | API `nomina/quincenas-volante.ts:95-98` | Pasarlo a `shared/nomina-volante.ts` |
| CON-hon4c2-007 | Mejora | Validación a mano: `decision` libre, nota cortada sin aviso | API `novedades.ts:96`, `prestamos-escribir.ts:60,124`, `ponche/ajustes.ts:45`, `empleados-escribir.ts:184`, `estructura.ts:81` | Esquemas en shared con `z.enum` |
| CON-hon4c2-008 | Mejora | Diez cuerpos `Record<string, unknown>`; `AusenciaEntrada`/`SalidaEntrada` sin uso | web `nomina/api.ts:47-52,77-80,113,140,172`, `ficha/Familia.tsx:40,63` | Tipar con `z.input<…>` |
| CON-hon4c2-009 | Mejora | Salarios: web pide monto > 0, API acepta 0; «hoy» sin zona de Santo Domingo | web `ficha/Salarios.tsx:16,24`; API `empleados-escribir.ts:97` | `salarioSchema.safeParse` y `hoyRD()` |
| CON-hon4c2-010 | Mejora | Errores de Zod en inglés (confirmado: `honorarios/reporte?tipo=medico`) | shared `honorarios-reportes.ts:15`, `nomina-reportes.ts:20,23`; API `nomina/comun.ts:32` | Mensajes en los enums o `MENSAJES_VALIDACION` |
| CON-hon4c2-011 | Mejora | Acción huérfana `GET /api/nomina/categoria` | API `nomina/[accion]/route.ts:46` | Quitarla |
| CON-hon4c2-012 | Mejora | Tipos de shared exportados sin uso (`PermisosPeriodo`, `LoteBanco`, `FilaMiEstimado`, `EstadoObjecion`…) | shared `nomina-*.ts`, `honorarios-*.ts` | Usarlos o dejar de exportarlos |
