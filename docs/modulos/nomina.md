# Nómina, honorarios médicos y ponche (`nomina`)

Módulo nuevo de Ecognia (no viene del sistema anterior). Plan: [`../plan-nomina.md`](../plan-nomina.md); su §0 manda.
Esta ficha es la lista de lo que Carlos aprobó; nada de ella puede faltar al cerrar cada fase.

## Decisiones aprobadas (Carlos, 9-dic-2026, plan §8a)
- Nómina y honorarios quincenales (15 y 30).
- Honorarios sobre lo cobrado; insumos solo en los estudios que Carlos marque; el descuento al paciente, en proporción.
- Porcentajes por familia o especialidad, con excepciones por médico.
- ARS: el médico cobra su parte cuando la ARS paga; la glosa le baja la base.
- **Sin comisión por referir pacientes** (ética).
- Ponche en línea (geocerca obligatoria, foto opcional) y enlace automático con ZKTeco PUSH/ADMS en pon-3.
- Horas extra solo con aprobación; quien calcula no aprueba; préstamos y avances con tope del 30 % del neto; portal con
  el usuario del CRM; orden del plan §7.
- Tamaño de la empresa: Ecognia lo sugiere con trabajadores y ventas (predomina el mayor) y lo confirma quien aprueba.

## nom-0 (9-dic-2026)
- Parámetros legales verificados con fuente y fecha (plan §2a) en `nomina.parametros` y `nomina.isr_escala`, con
  vigencia; marca «Oficial» o «Por confirmar» en pantalla.
- Migración **091** (`sql/pg/091-nomina0-parametros.sql`): esquema `nomina`, parámetros, escala del ISR 2026 y 2027 y
  `categoria_empresa`.
- Permisos (grupo Finanzas › «Nómina y honorarios»): `puede_ver_nomina`, `puede_calcular_nomina`,
  `puede_aprobar_nomina`, `puede_pagar_nomina`, `puede_ver_honorarios`, `puede_gestionar_ponche`. Sin herencia: solo
  superadmin hasta que se asignen.
- Menú: Finanzas › Nómina (después de Compras y gastos). Ruta `/nomina` con `puede_ver_nomina`.
- API: `GET /api/nomina/parametros`.
- Pantalla: los parámetros vigentes hoy por grupo (TSS, DGII, salario mínimo y tamaño, Código de Trabajo), la escala
  del ISR con `Alternar` 2026 · 2027 y el bloque «Tamaño de la empresa».
- Cálculos en shared con su prueba (`packages/shared/test/nomina.test.ts`): `parametroVigente`, `escalaVigente`,
  `isrAnual` y `clasificarEmpresa`.

## Pendiente de datos de Carlos
- Tabla actual de acuerdos de honorarios (antes de hon-1).
- Médicos que facturan directo a la ARS (antes de hon-2).
- Modelo del reloj ZKTeco, con ADMS y de preferencia HTTPS (antes de pon-3).

## Cierre de nom-0 (9-dic-2026)
- `npm run verificar` en verde; `auditar-kit` 100 %; responsive sin fallas de 240 a 1440 px en `/nomina`.
- auditor-ui y auditor-seguridad: aplicados los arreglos del módulo (grupo «Otros», topes en RD$, tarjeta del kit,
  `EsqueletoModulo`, precarga, export con nombre, escala ISR con «hasta», nombres claros, permisos de nómina fuera de
  la plantilla del rol `admin` con su prueba, `Object.hasOwn` en la ruta, llaves foráneas y límites de ventas 2025).
- Regla de tamaño confirmada: Ley 187-17 art. 2 párr. I, predomina la variable superior.

## Propuestas al kit (esperan a Carlos; tocan todos los módulos)
1. `Filas` corta con «…» el nombre de la fila en el celular (`kit/estilos/09-listas.css`): una variante que envuelva el
   texto, porque la regla es que nada se corte.
2. Una variante de `Celda` y de la cabecera para cifras a la derecha (plan §0.4).
3. Fila de `Filas` en el celular más compacta (Valor y Desde en dos columnas).
4. Nómina con la plantilla completa (tarjetas de cifra, `PestanasGoo` y «Resumen») desde nom-1, cuando haya empleados.
