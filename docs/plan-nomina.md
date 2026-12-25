# Plan del módulo Nómina, Ponche y Honorarios médicos (propuesta, 27-nov-2026)

> **Propuesta para Carlos.** Se construye solo lo que apruebe, fase por fase (no se pasa a la siguiente sin terminar la
> actual). Reemplaza el resumen de `plan-modulos-nuevos.md` §5 y `plan-finanzas.md` fin-12. El CRM PHP **no tiene
> nómina**: es un módulo nuevo, con el kit, los permisos, la seguridad y la auditoría de siempre.
>
> Carlos (27-nov) pidió dos cosas más:
> - un **sistema de ponche en línea integrado a la máquina de ponche**;
> - **pagos de honorarios médicos por porcentaje de la producción**, como se hace en los centros de salud.
>
> Por eso el módulo tiene tres bloques que comparten las fichas, las reglas legales y la contabilidad: **Nómina**,
> **Ponche** y **Honorarios médicos**.

## 0 · Criterios vigentes para construirlo (Carlos, 9-dic-2026)

> El plan se escribió el 27-nov. Desde entonces se fijaron reglas nuevas: la identidad Ecognia, Tailwind + shadcn, la
> plantilla de página, las tarjetas de cifra, el rendimiento y la seguridad del login. Nómina es un módulo **nuevo**: nace
> cumpliéndolas, sin CSS viejo que migrar después. Si algo de las secciones de abajo choca con esta, **manda esta**.
> Antes de construir se lee `CLAUDE.md` y se carga la skill `ecognia-arquitectura`.

### 0.1 Estructura del código (skill `ecognia-arquitectura` y su `plantilla.md`)
- `packages/shared/src/nomina.ts`: tipos y Zod. **Todo cálculo de dinero va en shared con su prueba Vitest**: TSS con
  topes, ISR proyectado, honorarios, prorrateos, regalía y prestaciones.
- `apps/api/src/app/api/nomina/[accion]/route.ts`: ruta delgada con `conAuth('puede_…')` en cada acción.
- `apps/api/src/modulos/nomina/`: servicios `comun`, `leer`, `escribir` y uno por tema.
- `apps/web/src/modulos/nomina/` con `api.ts`, `useConsulta`, `useVista` y `clases.ts`, más una entrada en `registro.ts` con
  `permiso` y pantalla perezosa.
- Ficha `docs/modulos/nomina.md`. Máximo 300 líneas por archivo.
- Permisos nuevos: `puede_ver_nomina`, `puede_calcular_nomina`, `puede_aprobar_nomina`, `puede_pagar_nomina`,
  `puede_ver_honorarios` y `puede_gestionar_ponche`. **Quien calcula no aprueba**, y eso se revisa en el servicio.
- Datos: esquema `nomina`; migración nueva con el número tomado de `main` justo antes de crearla (hoy la siguiente es la
  091); `deleted_at`; `numeric(18,2)` en dinero. Cada nómina o liquidación aprobada genera su asiento confirmado con la
  integridad contable de fin-14a (cuadre y períodos cerrados), y su bloque «N» en `tools/cuadre.sql`.
- Parámetros legales en `nomina.parametros` con vigencia, nunca en el código; se verifican en nom-0 con su fuente y fecha.
- No se duplica nada (§5). La «nómina» de Empresas (empresas-3, migración 088) es la lista de empleados de las **empresas
  cliente**. No se mezcla con los empleados propios del centro.
- Nada se relaciona con el sistema anterior: es un módulo nuevo y `sin-sistema-anterior --tope` no puede subir.

### 0.2 Línea gráfica de Ecognia (`docs/marca-ecognia.md` §10)
- Paleta Ecognia por defecto y la letra del sistema.
- Acento con `var(--ck-acc)` o `usePaleta()`; solo los colores semánticos son fijos.
- Sin «ECOMEDICC». En los volantes y documentos impresos sale la marca de la **empresa** (Mi empresa); en lo de plataforma
  sale Ecognia.
- Se conserva la identidad que manda el plan de rendimiento: vidrio, bordes con sombra doble, botón principal con
  degradado y el ícono en degradado del título.
- Claro y oscuro, y todo lo de Personalizar: paleta, vidrio, densidad y contenedor.

### 0.3 Tailwind + shadcn desde el primer día (`docs/plan-css-propio.md` R1–R14)
- Tokens solo en `estilos/tokens*.css`. **Cero CSS en `modulos/nomina`**, sin hex, sin `style={{}}` y sin valores
  arbitrarios. Las clases repetidas van en `clases.ts`.
- Piezas en este orden: kit / `components/ecognia` → `components/ui` (shadcn) → una pieza nueva en `components/` que se
  agrega a `/kit`. Una pantalla nunca da estilo propio.
- Homogeneidad (`docs/criterios-homogeneidad.md`): neutro por defecto, una sola pieza del kit por papel, una escala de
  letra (14 px en escritorio), y radios, bordes y sombras de los tokens (`--shadow-suave` en tarjetas y pastillas).
- Textos sin relleno (R13): botones con verbo, sin raya «—» y con los mensajes de `MENSAJES_VALIDACION`.

### 0.4 Plantilla de página y «Resumen» (como en Médicos y Empresas, #342–#346)
- **Orden fijo**, cada uno en su fila: **título → tarjetas de cifra → pestañas, con el botón «Resumen» a la derecha →
  filtros y búsqueda → contenido.** Sin cajas dentro de cajas (`ck-apilado`).
- **Tarjetas de cifra** (`TarjetasCifra`, en `components/ecognia/TarjetaCifra.tsx` desde ui-3b): ícono, etiqueta, cambio frente al período anterior, cifra y la mini
  gráfica que va con el dato (`MiniSerie`, `MiniBarras` o `MiniMedidor`). Las cifras que filtran son botón. En celular van
  en dos columnas. Ejemplos: costo de la quincena, empleados activos, honorarios por liquidar y pendientes de aprobar.
- **Panel «Resumen»** (`kit/FranjaResumen`) con identidad propia, que alude a la nómina. Sigue la receta común:
  - cifras grandes (`CifrasGrandes`);
  - la gráfica principal a lo ancho, en 2D·3D con la burbuja de estado;
  - tarjetas de dos en dos (`ck-resumen__ancha` para las anchas);
  - `ListaBarras` y `Leyenda` para rankings.
- **Pestañas**: `PestanasGoo` para 3 o más secciones, por ejemplo Empleados, Nóminas, Honorarios, Ponche y Parámetros.
  `Alternar` para 2 o 3 opciones dentro de una tarjeta.
- **Tablas**: la de Órdenes (`.ck-lista` + `.ck-filas`, o `Tabla`/`Celda`, que era `Filas`), con la columna «Acciones», cifras a la
  derecha y tabulares, y la paginación del kit dentro de la lista.
- **Fichas** (empleado, médico con honorarios) en pestañas, como la ficha de Empresas.
- **Gráficas**: barras y mapas de calor con `Alternar` 2D·3D y la burbuja de estado (`kit/graficas/`). Líneas y donas en 2D.

### 0.5 Rendimiento (`docs/plan-rendimiento.md`)
- Pantalla perezosa (`cargar(() => import(...))`) y precarga en cola desde `registro.ts`. Las librerías pesadas (PDF y
  Excel) llegan solo cuando se usan. El JS inicial sigue por debajo de 300 KB y el CSS inicial por debajo de 90 KB.
- Carga sin saltos:
  - `kit/EsqueletoModulo` mientras llega el código o los datos;
  - las cifras y los bloques reservan su alto real (como `PulsoDinero`);
  - las mediciones de adorno van después del primer pintado (`lib/trasPintar.ts`).
- La API manda listas paginadas y resúmenes ya agregados. El cálculo de una nómina se hace en una transacción, nunca fila
  por fila desde el navegador.
- Metas del perfil modesto (`npm run rendimiento:medir`): el título en menos de 1,5 s, la página completa en menos de
  2,5 s, saltos (CLS) por debajo de 0,02 y 50 cuadros por segundo o más.

### 0.6 Seguridad y privacidad (`docs/seguridad.md`)
- Salarios, cédulas, cuentas de banco y documentos del empleado son privados:
  - nunca en la URL, en `localStorage` ni en la consola;
  - archivos solo por `lib/archivos.ts`;
  - volantes con enlace firmado y de un solo uso.
- Exportaciones (Excel, archivo del banco, TSS, DGII) y aprobaciones registradas en la bitácora.
- Sin JS en línea, por la CSP. `npm run revisar-rutas` en verde.
- Solo datos ficticios en pruebas y capturas.

### 0.7 Responsive, accesibilidad y cierre de cada fase
- De 240 a 1440 px, también en equipos de menos de 300 px y en el celular en horizontal. Nada cortado ni que ensanche la
  página. Objetivos táctiles de 44 px o más, foco visible, nada que dependa del mouse y contraste AA en claro y oscuro.
- Al cerrar cada fase:
  - `npm run verificar`;
  - `npm run auditar-kit` sin ✗;
  - `antislop-ui` al construir y `unslop-ui --surface` como pase final;
  - `critique`, `audit` y `polish` de `ecovita-diseno`;
  - auditores según la fase: `auditor-finanzas` y `auditor-flujos` en lo que mueve dinero, `auditor-roles`,
    `auditor-seguridad`, `auditor-estados` y `auditor-responsive`;
  - 1 o 2 capturas (escritorio y celular);
  - ficha y traspaso («Dónde quedamos» y «En curso») al día;
  - PR desde `modulo/nomina` con fusión automática.
- Un chat nuevo por fase. Las decisiones se le preguntan a Carlos todas juntas, una vez por fase.

## 1 · Qué resuelve
Pagar bien, a tiempo y declarado a cada persona de la clínica:
- **Personal fijo** (recepción, enfermería, técnicos, administración): nómina con TSS e ISR, a partir del ponche.
- **Médicos:** asalariados, por honorarios (porcentaje o monto por estudio sobre su producción) o mixtos (salario más
  porcentaje).

Sale de aquí:
- cuánto cobra cada uno;
- cuánto se le retiene;
- cuánto le cuesta a la clínica (aportes, INFOTEP y provisiones);
- qué se declara: TSS, IR-3, IR-13, IR-17 y 606;
- el pago (archivo del banco o efectivo) y su asiento.

Cada monto dice de dónde viene, y nadie paga lo que no aprobó otra persona.

## 2 · Reglas de la República Dominicana (vigentes a nov-2026; **verificadas en nom-0, ver §2a**)
Los valores **no van en el código**. Van en `nomina.parametros`, con vigencia. Cuando la ley cambia, se agrega una
fila nueva y cada período usa lo que regía en su fecha.

| Tema | Regla | Fuente a confirmar |
|---|---|---|
| AFP (Ley 87-01) | Empleado 2.87 %; empleador 7.10 %; tope 20 salarios cotizables (RD$ 464,460 desde feb-2026) | TSS, Res. 01-2025 |
| SFS | Empleado 3.04 %; empleador 7.09 %; tope 10 salarios (RD$ 232,230); dependientes adicionales a cargo del empleado | TSS |
| SRL | Solo el empleador, ~1.10 % (según la actividad); tope 4 salarios (RD$ 92,892) | TSS |
| INFOTEP | Empleador 1 % de la nómina; empleado 0.5 % de la bonificación | Ley 116-80 |
| ISR asalariados | 2026: exento hasta RD$ 416,220 al año; luego 15/20/25 % por tramos (Res. DDG-AR1-2026-00001). **Desde 2027**, nueva escala por la Ley 30-26 (exento mayor, tramo de 27 %, ajuste por inflación) | DGII |
| Base del ISR | Salario − AFP − SFS del empleado; se proyecta al año y se retiene 1/12 por mes o 1/24 por quincena | DGII, Guía 11 |
| **Retención a honorarios** (persona física) | **15 %** como pago a cuenta (Ley 30-26, art. 309 del Código Tributario; antes 10 %). Las fuentes no coinciden en la fecha de inicio: 1-jul-2026 (Aviso 10-26) o el ejercicio 2027. Se confirma en el aviso oficial. A una sociedad médica (SRL) no se le retiene así. Se declara en el IR-17 (día 10) y el 606 | DGII |
| Comprobante del honorario | El médico con RNC factura a la clínica con su NCF o e-CF. Sin RNC, la clínica emite el comprobante de compras (B11 / E41) | DGII |
| Salario mínimo | Por tamaño de empresa (CNS-01-2025, desde feb-2026: de RD$ 16,993.20 a 29,988); la salud privada no tiene tarifa propia | Ministerio de Trabajo |
| Salario diario | Mensual ÷ 23.83 | Código de Trabajo |
| Jornada y extras | 44 h semanales; +35 % de 44 a 68 h; +100 % pasadas 68; nocturna +15 %; descanso o feriado trabajado +100 % | CT arts. 147, 203-205 |
| Vacaciones | 14 días laborables tras 1 año; 18 tras 5; proporcionales al salir | CT art. 177 |
| Regalía pascual | 1/12 de lo devengado, antes del 20-dic; exenta de ISR y TSS hasta 5 salarios mínimos | CT art. 219 |
| Bonificación | 10 % de los beneficios; tope de 45 días (menos de 3 años) o 60 (3 o más) | CT art. 223 |
| Prestaciones | Preaviso (7, 14 o 28 días) y cesantía (6, 13, 21 o 23 días por año) según el tiempo y la causa | CT arts. 76 y 80 |
| Licencias | Maternidad 14 semanas (subsidio SFS); paternidad 2 días; enfermedad con subsidio SFS desde el 4.º día | CT y Ley 87-01 |
| ARS | La ARS paga en un plazo de 10 días (Ley 87-01, art. 171), pero con **glosas** (objeciones) que bajan o retrasan el pago | Ley 87-01, SISALRIL |
| Datos personales | Huellas y fotos son datos sensibles: la huella se queda en el reloj; Ecognia guarda solo la marca y, si se usa, la foto, en privado | Ley 172-13 |

### 2a · Verificado en nom-0 (9-dic-2026)
Lo que se cargará en `nomina.parametros`, con su vigencia. ✓ = fuente oficial leída; ◐ = prensa o guías que coinciden,
pendiente del documento oficial (el PDF de la TSS da 404 y la nota de Presidencia, 403).

| Parámetro | Valor | Vigencia | Fuente |
|---|---|---|---|
| Salario de referencia para topes TSS | RD$ 23,223.00 (antes 21,674.80) | 1-feb-2026 | ◐ TSS Res. 01-2025, según elDinero (4-feb-2026) |
| Tope AFP / SFS / SRL | 464,460 / 232,230 / 92,892 (20, 10 y 4 salarios) | 1-feb-2026 | ◐ ídem; la aritmética cuadra |
| AFP | Empleado 2.87 %, empleador 7.10 % (total 9.97 %) | — | ◐ Ley 87-01 mod. por Ley 188-07 |
| SFS | Empleado 3.04 %, empleador 7.09 % (total 10.13 %) | — | ◐ Ley 188-07 |
| SRL | Solo el empleador; 1.10 % a 1.30 % según la clase de riesgo | — | ◐ **se toma de la factura de la TSS de la clínica** |
| ISR asalariados 2026 | Exento hasta 416,220.00; 15 % hasta 624,329.00; 31,216 + 20 % hasta 867,123.00; 79,776 + 25 % encima | 2026 | ✓ DGII, «Escala retención asalariados 2026» |
| ISR personas físicas 2027 | Exento hasta 480,000.00; 27 % sobre 4,800,000.01; tramos medios 15 % hasta 685,000 y 20 % hasta 910,000 | Ejercicio 2027 | ✓ exento y 27 %: DGII Aviso 10-26 (art. 10); ◐ tramos medios; la DGII publica la tabla en enero |
| Retención a honorarios (persona física) | 15 % (antes 10 %), según la fecha del **pago** | 1-jul-2026 (IR-17 de julio) | ✓ DGII Aviso 10-26 (art. 17) y respuesta oficial de la DGII |
| Impuesto a cheques y transferencias | 0.20 % | 3-jul-2026 | ✓ DGII Aviso 10-26 (art. 40); afecta el costo del pago por banco (nom-4) |
| Salario mínimo no sectorizado | Micro 16,993.20; pequeña 18,421.20; mediana 27,489.60; grande 29,988.00 | 1-feb-2026 | ◐ CNS-01-2025 (EY, Hoy) |
| INFOTEP | Empleador 1 %; empleado 0.5 % de la bonificación | — | ◐ Ley 116-80 (sin cambio) |

Sin cambio respecto del §2 (Código de Trabajo): jornada y extras, vacaciones, regalía, bonificación, preaviso, cesantía y
salario diario (÷ 23.83). Antes de nom-3 se vuelve a mirar si la TSS publicó topes nuevos y la tabla 2027 de la DGII.

### 2b · Tamaño de la empresa y salario mínimo que se vigila (investigado el 9-dic-2026)
- **La regla:** el Comité Nacional de Salarios clasifica con los criterios de la Ley 488-08 modificada por la Ley 187-17:
  **cantidad de trabajadores y ventas brutas anuales**. Si los dos criterios dan escalas distintas, **predomina la
  superior** (Ley 187-17 art. 2 párr. I, «la variable superior»; lo aplican las Res. CNS). Topes de la ley: micro hasta 10 trabajadores, pequeña de 11 a 50, mediana de
  51 a 150; las ventas se indexan cada año por el IPC y las publica el MICM (2025: micro hasta RD$ 11,419,854.62, pequeña hasta 77,084,018.72, mediana hasta 288,351,329.30).
  ◐ Fuentes: Ley 187-17, boletín MICM 2020, Hoy (Consultorio Laboral CNS-01-2025).
- **Cómo lo hacen otros sistemas:** las nóminas comerciales de RD (Alegra y similares) piden escoger la categoría a mano
  y no la recalculan. Ecognia tiene las dos cifras: los empleados activos (Nómina) y las ventas (Finanzas).
- **Cómo lo hará Ecognia** (nom-0 deja la tabla; el cálculo, en nom-1):
  1. Los umbrales (trabajadores y ventas por categoría) van en `nomina.parametros` con vigencia, como el resto.
  2. Ecognia calcula la **categoría sugerida** con los empleados activos de la nómina y las ventas cobradas de los últimos
     12 meses, y aplica «predomina la superior».
  3. Si la sugerida cambia, sale un aviso en Nómina; quien tenga `puede_aprobar_nomina` la confirma y queda en el historial
     (`nomina.categoria_empresa`, con vigencia y quién la confirmó). Cada período usa la categoría vigente en su fecha.
  4. Se cuentan los trabajadores con contrato en la nómina, también los dueños que cobran salario.
- **Hoy:** 3 trabajadores (micro por ese criterio). La categoría la decide también la venta anual: si pasa de
  RD$ 11.4 millones, la empresa es **pequeña** y el mínimo vigilado sube de 16,993.20 a 18,421.20.

Cada número tiene una prueba automática con un caso verificado a mano y contra la calculadora oficial. Si una fuente
oficial contradice esta tabla, manda la fuente y se anota aquí.

## 3 · Bloque Ponche: en línea y con la máquina de ponche
**Tres formas de marcar, una sola lista de marcas** (`nomina.marcas`, inmutable). Cada marca guarda:
- quién marcó;
- la hora del servidor y la del equipo;
- el origen: reloj, web, móvil o kiosco;
- el equipo y, si aplica, la ubicación y la foto.

1. **Máquina de ponche (biométrico) en tiempo real.**
   - Los relojes ZKTeco y compatibles se configuran con la dirección de Ecognia (PUSH/ADMS, «servidor en la nube»).
   - El reloj llama solo, por HTTP, a `/iclock/cdata` (marcas), `/iclock/getrequest` (comandos) y `/iclock/devicecmd`
     (confirmación). No hace falta IP fija ni un programa en la PC.
   - **Equipos registrados:** solo se aceptan los números de serie dados de alta (Configuraciones › Nómina ›
     Relojes), con límite de peticiones. Cada lote queda en la bitácora.
   - **Comandos desde Ecognia:**
     - poner la hora del reloj;
     - dar de alta o de baja a un empleado (con su código y su PIN);
     - pedir las marcas que falten.
   - **La huella no sale del reloj.**
   - **Relojes sin red:** importar el archivo que se baja por USB (`attlog` o CSV).
   - **Relojes viejos que solo hablan por el puerto 4370:** el conector local, como el de las impresoras
     (`plan-impresoras.md`).
2. **Ponche en línea (web y móvil, PWA).**
   - Botón «Ponchar entrada / salida» con:
     - **geocerca**: dentro del radio de la sede;
     - **dispositivo vinculado** al empleado;
     - **foto opcional** en el momento;
     - aviso si la IP no es la de la clínica.
   - Para médicos que entran por varias sedes, personal de visitas y guardias.
   - **Sin conexión:** la marca se guarda en el teléfono con su hora y sube al volver. Queda marcada «fuera de línea»
     (lo mismo que se aprendió en el POS sin conexión).
3. **Kiosco en recepción:** una tableta con PIN o código QR del empleado, más una foto. Para quien no tiene reloj ni
   teléfono.

**Reglas y tablero:**
- **Horarios y turnos:**
  - turno fijo o rotativo;
  - guardias de 12 o 24 h;
  - turnos que cruzan la medianoche;
  - tolerancia de entrada;
  - descanso semanal.

  Los feriados y el horario de los médicos son **los mismos de la Agenda** (ag-1 §3.8): no se cargan dos veces.
- **Cálculo automático:** tardanzas, salidas tempranas, ausencias, horas extra (35 % y 100 %) y nocturnas. Pasan a la
  nómina como **novedades que un supervisor aprueba**. Nada se paga solo porque el reloj lo dijo.
- **Correcciones:**
  - la marca original no se borra;
  - una marca olvidada o mala se corrige con un ajuste, con motivo, quién y cuándo, y aprobación;
  - el reporte muestra el original y el ajuste.
- **Tablero en vivo «Quién está»:** presentes, tarde, ausentes y en vacaciones. Si un médico poncha su entrada, la
  Agenda lo ve como llegado (su sala de espera empieza a correr).
- **Seguridad del ponche:**
  - la hora es la del servidor;
  - se descartan marcas repetidas en 2 minutos;
  - la foto queda privada;
  - el permiso para corregir es aparte;
  - `auditor-seguridad` prueba que no se pueda marcar por otro.

### 3a · ZKTeco PUSH/ADMS: sí existe la modalidad automática (investigado el 9-dic-2026)
- El reloj (en modo ADMS o «Cloud Server Setting») **llama él a Ecognia**: no hace falta abrir puertos en la clínica.
  Al encender se presenta con su número de serie en `/iclock/cdata`; cada ponche lo envía al momento (`table=ATTLOG`),
  y pregunta cada pocos segundos en `/iclock/getrequest` si hay órdenes (poner la hora, altas y bajas).
- **Ecognia lo recibe en pon-3**: solo relojes registrados por número de serie (`nomina.relojes`), cada marca queda
  inmutable con el origen «reloj», y la huella nunca sale del aparato (Ley 172-13).
- **Al comprar el reloj:** pedir uno con **ADMS/PUSH** (SpeedFace, MB, uFace, K o iClock según el firmware) y, mejor, con
  **HTTPS**; algunos firmwares solo hablan HTTP y entonces se usa un puente seguro. ◐ Fuentes: guías e integraciones de
  ERPNext y Odoo; se confirma con el manual del modelo que se compre.

### 3b · Investigación y decisiones del 15-dic-2026
Carlos aprobó D1–D14 («apruebo todo lo recomendado»): almuerzo marcado (D9), horas extra por semana según el Código con
aviso de 80 por trimestre (D10), nocturno con 15 % (D11), pedido de corrección desde el teléfono (D12), avisos al
supervisor (D13) y cierre de la asistencia antes de la quincena (D14). Orden: pon-1 → pon-2 → pon-4 → pon-3. Detalle y
fuentes en [`propuesta-ponche.md`](propuesta-ponche.md).

## 4 · Bloque Honorarios médicos por producción
**Así se hace en los centros de salud:**
- cada médico tiene un **acuerdo**, con un porcentaje o un monto por estudio, según la especialidad o el servicio;
- la clínica cobra al paciente o a la ARS;
- en cada período **liquida** al médico su parte de lo producido, con el detalle de cada servicio;
- le **retiene** el ISR que manda la ley;
- le paga y lo declara.

En Ecognia la base ya existe: la **producción por médico** de ag-2d (`agenda/dinero.ts`), con una sola fuente,
contada por movimiento y repartida por línea o estudio.

**Acuerdo por médico** (`nomina.acuerdos_medico`, con vigencia):
- **Modelos** (se pueden combinar):
  - porcentaje de lo cobrado *(por defecto)*;
  - porcentaje de lo facturado;
  - monto fijo por estudio;
  - fijo más porcentaje;
  - escalonado por volumen (por ejemplo, 50 % hasta 100 estudios y 55 % después);
  - mínimo garantizado al mes;
  - salario más porcentaje sobre una meta. Este va por nómina, como concepto «comisión por producción», y sí cotiza TSS
    y grava ISR.
- **Por qué:** por ítem, familia o especialidad, con excepciones por médico. Ejemplo: consulta 70 %, sonografía 40 %,
  lectura de rayos X RD$ 300 fijos.
- **Rol en el estudio:** quien lo **realiza**, quien lo **lee o informa** (el informe firmado en PACS) y el
  **asistente**. Cada rol tiene su regla, para que dos médicos del mismo estudio cobren su parte.
- **Base del porcentaje** *(propuesta; Carlos decide en §8)*:
  - el neto de la línea, sin ITBIS (los servicios médicos están exentos);
  - el descuento se reparte en proporción;
  - opcional: menos el costo de los insumos que se consumieron (inventario por cita).

**Qué entra y cuándo:**
- **Cobro directo del paciente:** entra el día que se cobra. Si se anula, resta en la liquidación siguiente, que nunca
  borra una ya pagada.
- **Parte de la ARS:**
  - entra cuando la ARS paga, no cuando se factura;
  - la **glosa** (lo que la ARS no paga) baja la base del médico;
  - la diferencia o copago que paga el paciente entra como cobro directo.
- **Honorario que el médico le factura directo a la ARS:** se marca en la línea y **no se liquida** (la ARS se lo paga
  a él). Sale en el reporte para que nadie lo cobre dos veces.
- **Nada se liquida dos veces:** cada parte (movimiento × línea × médico × rol) se liquida una sola vez, con un
  índice único.

**Liquidación** (`nomina.liquidaciones_honorarios`):
- **Período:** quincenal o mensual.
- **Detalle:** por servicio, con fecha, estudio, paciente (iniciales en la vista del médico), base, regla y monto. Se
  suman ajustes, anulaciones, glosas, adelantos y préstamos.
- **Estados:** borrador → **revisión del médico** (la ve en su portal y puede objetar una línea, con motivo) →
  aprobada (por otra persona) → pagada.
- **Retención de ISR:** 15 % a una persona física (con la tasa vigente del §2); no a una sociedad.
- **Comprobante:** se registra el NCF o e-CF del médico, o se emite el B11/E41 si no tiene RNC.
- **Pago:** por Tesorería, con el asiento:
  - Debe: gasto de honorarios médicos;
  - Haber: retenciones por pagar y honorarios por pagar.
- **Al cerrar el mes:** el IR-17 (día 10), el 606 y la constancia de retención de cada médico.

**Portal del médico:**
- su producción en vivo (la misma cifra del recibo de cierre);
- sus liquidaciones y volantes;
- objeciones;
- constancias de retención.

**Cuadre:**
- liquidado = producción × reglas;
- nada liquidado dos veces;
- lo anulado se descuenta;
- retenido = IR-17.

## 4b · Recursos Humanos: comparación con Kontab y Gestión Negocio (Claro) — Carlos, 27-nov
Carlos mandó los menús de Nómina de **Kontab** y de Recursos Humanos de **Gestión Negocio (Claro)**. Son referencia de
funciones, nunca de diseño. **Todo lo de ellos está en el plan** y cada punto tiene su fase:

| Función (Kontab / Claro) | Dónde va en Ecognia |
|---|---|
| Empleados · Empleado · Tipo de empleado · Departamento | nom-1 (ficha, tipos: fijo, temporal, por obra, médico asalariado u honorarios) |
| Cambio de salario · Nivel salarial | nom-1: historial con vigencia y **escalas salariales** por cargo (nivel, mínimo y máximo) |
| Dependiente · Parentesco | nom-1: dependientes con parentesco; los **adicionales del SFS** se descuentan al empleado (nom-3) |
| Nivel académico | nom-1: formación, títulos y **exequátur**, colegiatura y certificaciones (ver más abajo) |
| Beneficios · Bono · Bono de ley · Comisión | nom-2 (conceptos: beneficios fijos, bonos, comisiones) y nom-7 (bonificación de ley) |
| Deducciones · Deducciones periódicas · Préstamo | nom-2 (descuentos únicos o periódicos; préstamos y avances con cuotas) |
| Tanda | nom-2, **opcional**: ahorro en tanda entre empleados, como un descuento periódico y un pago por turno; solo si Carlos lo quiere |
| Cálculo de nómina · Proceso nómina · Configuración nómina | nom-3 y nom-0 |
| Gestión de envíos · Registro de pagos | nom-4 (volantes por correo o WhatsApp, en lote; archivo del banco y registro de cada pago) |
| Autodeterminación · Reporte novedades TSS | nom-5 (archivo para el SUIR+ y novedades: ingreso, salida, cambio de salario, licencias) |
| **Reporte DGT** | nom-5: **DGT-3** (planilla de personal fijo, cada año antes del 15 de enero, por el SIRLA) y **DGT-4** (cambios en esa planilla), del Ministerio de Trabajo |
| Asistencia diaria · Marcas del reloj · Relojes biométricos · PINes del reloj · Ponche | pon-1 a pon-4 |
| Horas extra | pon-4 → novedades con aprobación → nom-3 |
| Vacaciones · Ausencia · Licencia · **Permiso** | nom-6 (también los permisos de horas o días, con o sin goce de sueldo) |
| Días feriados · Calendario | pon-1 (los mismos feriados de la Agenda) y un calendario de RR. HH. (cumpleaños, aniversarios, vencimientos) |
| Salario de Navidad | nom-7 (regalía pascual) |
| Salida de empleado | nom-8 (liquidación y prestaciones) |
| Solicitudes RR. HH. | **rrhh-1** (nuevo): autoservicio del empleado (carta de trabajo, constancia de salario, vacaciones, permisos, adelantos), con aprobación y la carta generada en PDF |
| Reportes RR. HH. | nom-9 y el módulo Reportes (`plan-reportes.md`, grupo RR. HH.) |

**Lo que un CRM médico necesita además** (ni Kontab ni Claro lo traen; va en **rrhh-1** y **rrhh-2**):
- **Habilitación del personal de salud:** exequátur y número del Colegio Médico, colegiatura de enfermería y
  certificaciones (BLS, ACLS, radioprotección), con **aviso antes de que venzan**. Un médico con el exequátur vencido no
  se puede agendar sin advertencia.
- **Salud del personal:** vacunas (hepatitis B, influenza…) y chequeos.
- **Dosimetría** para el personal de rayos X: registro mensual de la dosis, con alerta si pasa del límite.
- **Expediente del empleado:** contrato, cédula, títulos, certificados y amonestaciones, todo privado. Lleva contacto de
  emergencia.
- **Capacitaciones:** cursos con su fecha y su certificado.
- *(Opcional, después)* evaluación del desempeño.

**Fases nuevas del Bloque D:**
| Fase | Qué se entrega |
|---|---|
| **rrhh-1** | Expediente y autoservicio: documentos, contactos de emergencia, solicitudes (cartas, constancias, permisos, adelantos) con aprobación, cartas en PDF, calendario de RR. HH. |
| **rrhh-2** | Personal de salud: exequátur, colegiatura y certificaciones con vencimientos, vacunas, dosimetría, capacitaciones; avisos en el tablero y en la Agenda |

## 5 · Cómo encaja con lo que ya hay (sin duplicar)
- **Usuarios y Médicos:** un empleado puede ser usuario, médico (`clinico.medicos`), las dos cosas o ninguna. Se
  enlaza; no se copian datos.
- **Agenda:** horarios y feriados compartidos; una vacación o licencia aprobada bloquea la agenda; el ponche marca la
  llegada del médico; la producción por médico es la base de los honorarios.
- **PACS e Inventario:**
  - el informe firmado da el rol «lee o informa»;
  - el consumo por cita da el costo de insumos, si Carlos lo quiere en la base.
- **Ventas y ARS:** líneas con su médico (ag-4); la parte de la ARS entra cuando se cobra a la ARS. Las glosas vienen
  del módulo de reclamaciones a ARS cuando exista; mientras tanto, se registran a mano.
- **Tesorería y Contabilidad:** el pago sale de un banco o una caja con su movimiento, y lleva un asiento por nómina o
  liquidación aprobada.
- **Fiscal:** el calendario avisa la TSS (3.er día hábil), el IR-3 (vía SUIR+), el IR-17 y el 606 (día 10) y el IR-13.
- **Empresas (salud ocupacional):** su «nómina» es la lista de empleados de la empresa cliente. No se mezcla.
- **Multiempresa:** cada empresa del dueño tiene su nómina, sus relojes, su RNC y su registro en la TSS.

## 6 · Datos (PostgreSQL, esquema `nomina`; migraciones `sql/pg/NNN-nomina-*.sql`)
- **Personas y estructura:**
  - `empleados` (con `usuario_id`, `medico_id` y `deleted_at`);
  - `salarios` (historial con vigencia);
  - `departamentos`, `cargos` y `centros_costo`.
- **Reglas:**
  - `parametros` (ley, con vigencia);
  - `conceptos` (con banderas: cotiza TSS, grava ISR, entra en regalía, y su cuenta contable).
- **Nómina:**
  - `novedades`, `prestamos` y `prestamo_cuotas`;
  - `periodos` (borrador → calculada → aprobada → pagada → cerrada);
  - `nomina_lineas` (con la base de cada número);
  - `vacaciones`, `licencias` y `liquidaciones`.
- **Ponche:**
  - `relojes` (número de serie, sede, último contacto y comandos pendientes);
  - `marcas` (inmutable), `marca_ajustes`, `horarios`, `turnos` y `geocercas`.
- **Honorarios:**
  - `acuerdos_medico` y `reglas_honorario` (con vigencia);
  - `honorario_partes` (movimiento × línea × médico × rol; índice único);
  - `liquidaciones_honorarios`, `honorario_objeciones` y `glosas`.
- **Archivos:**
  - `envios_tss` y `archivos_banco` (hash y quién los generó).

Salarios, préstamos y cuentas bancarias son datos sensibles: las cuentas van cifradas y en pantalla solo se ven los
4 últimos dígitos.

## 7 · Fases
**Bloque A · Nómina base** (para poder pagar y declarar):
| Fase | Qué se entrega |
|---|---|
| **nom-0** | Decisiones (§8); parámetros legales verificados en las fuentes oficiales; permisos; menú; esquema `nomina` |
| **nom-1** | Empleados: ficha, historial de salario, departamentos, cargos, centros de costo, enlace con Usuarios y Médicos, importar desde Excel, documentos privados |
| **nom-2** | Conceptos y novedades; préstamos y avances con cuotas |
| **nom-3** | Motor de cálculo: quincenal y mensual, TSS con topes, ISR proyectado, salario mínimo vigilado, vista previa con cada número explicado; flujo calculada → aprobada (por otra persona) |
| **nom-4** | Volantes (PDF, correo, WhatsApp y portal) y pago (archivo del banco, cheque o efectivo), con asiento y Tesorería |
| **nom-5** | Declaraciones: archivo y novedades de la TSS, IR-3 vía SUIR+, IR-13, **DGT-3 y DGT-4** del Ministerio de Trabajo (SIRLA); avisos del calendario fiscal |

**Bloque B · Ponche:**
| Fase | Qué se entrega |
|---|---|
| **pon-1** | Horarios, turnos y guardias (con los de la Agenda), feriados compartidos, tolerancias, geocercas por sede |
| **pon-2** | Ponche en línea: web y móvil (PWA) con geocerca, dispositivo vinculado, foto opcional y modo sin conexión; kiosco con PIN o QR |
| **pon-3** | Máquina de ponche: servidor PUSH/ADMS en tiempo real, registro de relojes, comandos (hora, altas y bajas, re-envío), importar archivo USB, conector para relojes viejos |
| **pon-4** | Reglas y tablero: tardanzas, ausencias, horas extra y nocturnas → novedades **con aprobación**; correcciones con motivo; «Quién está» en vivo; llegada del médico en la Agenda; reportes de asistencia |

**Bloque C · Honorarios médicos:**
| Fase | Qué se entrega |
|---|---|
| **hon-1** | Acuerdos por médico: modelos (%, fijo, escalonado, mínimo, mixto), reglas por ítem, familia o especialidad y por rol (realiza, informa, asiste), con vigencia; simulador «¿cuánto cobraría con esta regla?» |
| **hon-2** | Motor de partes: de la producción (`dinero.ts`) a `honorario_partes`, con roles de PACS, insumos opcionales, parte de la ARS al cobrarse, glosas, honorario directo a la ARS excluido y anulaciones como ajuste; producción liquidable en vivo |
| **hon-3** | Liquidación: período, detalle, revisión y objeciones del médico, aprobación, retención del 15 % (o la vigente), comprobante (NCF del médico o B11/E41), pago por Tesorería y asiento |
| **hon-4** | Declaraciones y portal: IR-17, 606, constancias de retención, portal del médico, reportes (honorarios por médico, por estudio, margen clínica/médico) |

**Bloque D · Completar la nómina:**
| Fase | Qué se entrega |
|---|---|
| **nom-6** | Vacaciones y licencias: saldo por antigüedad, solicitudes y aprobación, licencias con subsidio SFS, bloqueo en la Agenda |
| **nom-7** | Regalía pascual y bonificación |
| **nom-8** | Salidas: liquidación por renuncia, desahucio, despido o dimisión; carta y descargo; novedad de salida en la TSS |
| **nom-9** | Reportes (costo por departamento, centro de costo y médico; provisiones), auditoría con `auditor-finanzas`, `auditor-seguridad`, `auditor-roles` y `auditor-responsive`; cuadre del bloque «N» |

**Orden propuesto:** nom-0 → nom-1 → **hon-1 a hon-4** → nom-2 a nom-5 → pon-1 a pon-4 → nom-6 a nom-9 → rrhh-1 y rrhh-2. Los
honorarios van antes porque la producción por médico ya existe y es lo que más dinero mueve en una clínica. Carlos
decide el orden (§8).

**Al cerrar cada fase:**
- ficha de paridad (`docs/modulos/nomina.md`);
- el cierre del §0.7 (capturas, auditores, kit y antislop);
- `npm run verificar` y un PR en verde.

Lo que mueve dinero se prueba con datos **ficticios** y el cuadre (`tools/cuadre.sql`, bloque «N»):
- la suma de las líneas da el neto;
- el neto pagado da el banco;
- lo retenido da lo declarado;
- cada nómina o liquidación aprobada tiene su asiento;
- ningún honorario se liquida dos veces;
- nadie queda bajo el salario mínimo sin una advertencia aprobada.

## 8 · Decisiones para Carlos (con la propuesta por defecto)
1. **Frecuencia:** nómina quincenal (15 y 30); honorarios quincenales o mensuales. *(propuesta: los dos quincenales)*
2. **Honorarios, base:**
   - ¿sobre lo cobrado o lo facturado? *(propuesta: lo cobrado, como el recibo de cierre)*;
   - ¿se descuentan los insumos? *(propuesta: no, salvo en los estudios que Carlos marque)*;
   - ¿el descuento al paciente lo absorben los dos en proporción? *(propuesta: sí)*.
3. **Honorarios, porcentajes:** ¿por especialidad, por estudio o por médico? *(propuesta: regla por familia o
   especialidad con excepciones por médico)*. Carlos pasa la tabla actual de acuerdos para cargarla.
4. **ARS:** ¿el médico cobra su parte cuando paga la ARS? *(propuesta: sí, y la glosa le baja la base)*. ¿Qué médicos
   le facturan directo a la ARS?
5. **Comisión por referir pacientes:** *(propuesta: **no** se incluye)*. En medicina puede chocar con la ética médica y
   la ley; se agrega solo si Carlos lo confirma con su asesor.
6. **Máquina de ponche:** ¿marca y modelo de los relojes que tiene o va a comprar? *(propuesta: ZKTeco con
   PUSH/ADMS)*. Si no hay reloj, el ponche en línea basta.
7. **Ponche en línea:** ¿quién puede marcar desde el teléfono (todos, solo médicos, solo quien Carlos diga)? ¿Foto
   obligatoria? *(propuesta: geocerca obligatoria y foto opcional)*.
8. **Horas extra:** se pagan **solo con aprobación** del supervisor. *(propuesta)*
9. **Quién aprueba:** la nómina y las liquidaciones las aprueba quien tenga el permiso, y no puede ser quien calculó.
   *(propuesta)*
10. **Préstamos y avances a empleados y médicos:** sí, con cuotas y tope por quincena. *(propuesta)*
11. **Portal del empleado y del médico:** sí, con su usuario del CRM. *(propuesta)*
12. **Orden y fecha:** el de §7 o el que Carlos diga.

### 8a · Respuestas de Carlos (9-dic-2026)
- **Aprobadas como se propusieron:** 1 (quincenal 15 y 30), 2 (base: lo cobrado; insumos solo en los estudios que marque;
  descuento en proporción), 3 (regla por familia o especialidad con excepciones por médico), 4 (la ARS paga → el médico
  cobra; la glosa baja la base), 7 (geocerca obligatoria, foto opcional), 8, 9, 10 (tope 30 % del neto), 11 y 12 (orden del §7).
- **5 · Comisión por referir: NO, por ética.** No se construye ni se deja preparada.
- **6 · Ponche:** en línea, y además enlace automático con ZKTeco por PUSH/ADMS (pon-3): al marcar en el reloj, la marca
  entra sola en Ecognia. Ver §3a.
- **Tamaño de la empresa (salario mínimo):** hoy son 3 personas (una recepcionista y los dos dueños, que también trabajan).
  Carlos pide que la categoría **se ajuste sola** a medida que crece la nómina. Ver §2b.
- **Pendientes de datos de Carlos** (no frenan nom-0 ni nom-1): la tabla de acuerdos de honorarios (antes de hon-1), qué
  médicos facturan directo a la ARS (antes de hon-2) y el modelo del reloj (antes de pon-3).

## 9 · Fuera de alcance (por ahora)
- Nómina pública o de zonas francas.
- Pagos en dólares.
- API directa con la TSS: no hay API pública; se genera el archivo para el SUIR+.
- Reconocimiento facial propio (la foto es evidencia, no se compara sola).
- Reclutamiento y selección (vacantes, candidatos): sería una fase aparte si Carlos la pide. La evaluación del desempeño queda como opcional en rrhh-2.

## Fuentes consultadas (27-nov-2026; se confirman en nom-0 con los documentos oficiales)
- DGII, ISR: https://dgii.gov.do/cicloContribuyente/obligacionesTributarias/principalesImpuestos/Paginas/impuestoSobreRenta.aspx
- DGII, Guía 11 · Retenciones del ISR: https://dgii.gov.do/publicacionesOficiales/bibliotecaVirtual/GuiasContribuyente/Impuestos y Contribuciones/2-Guia-11-Retenciones del Impuesto Sobre la Renta.pdf
- Ley 30-26, retención del 15 % a honorarios (fecha de inicio a confirmar en el Aviso 10-26): https://siemprealdia.co/republica-dominicana/impuestos/retencion-del-isr-en-servicios-profesionales/ · https://blog.alegra.com/republica-dominicana/retencion-a-servicios-tecnicos-independientes/ · https://www.deloitte.com/latam/es/services/tax/perspectives/do-3jul26-ley-tributaria-cambios-isr-itbis-fiscalidad.html
- Escala ISR 2026 y 2027: https://blog.alegra.com/republica-dominicana/retenciones-isr-de-nomina/ · https://revistamercado.do/money-invest/daily-news/nueva-escala-del-isr-desde-cuanto-pagaras-impuesto-sobre-la-renta-en-rd-a-partir-de-2027/
- TSS, Res. 01-2025 y topes 2026: https://www.tss.gob.do/assets/reso01-2025.pdf · https://presidencia.gob.do/noticias/tss-informa-nuevos-topes-de-cotizacion-del-regimen-contributivo-del-sdss
- Salario mínimo 2026: https://www.ey.com/es_ce/technical/tax/tax-alerts/republica-dominicana-salario-minimo-2026
- ARS, plazo de pago y glosas: https://www.dida.gob.do/noticias/dida-llama-a-las-ars-a-cumplir-con-el-pago-puntual-a-medicos-y-prestadores-de-salud/ · https://www.elcaribe.com.do/panorama/almuerzo-semanal/andeclip-cuestiona-la-intermediacion-de-las-ars-en-la-seguridad-social/
- Liquidación de honorarios en software clínico: https://www.nubimed.com/blog/liquidacion-doctores-gestion-de-una-clinica/ · https://medinetapp.com/soluciones/honorarios-medicos · https://gestionclinicas.com/
- Máquina de ponche (protocolo PUSH/ADMS de ZKTeco): https://cdn.tvc.mx/media/92189/General-Introduction-of-PUSH-SDK-Protocol.pdf · https://github.com/xeechaun/ZKTecoPushSDK
- Ponche en línea con geolocalización (referencia de funciones): https://www.geovictoria.com/es-do/
- Planilla de personal fijo DGT-3 (Ministerio de Trabajo): https://presidencia.gob.do/noticias/ministerio-de-trabajo-recuerda-empleadores-que-el-plazo-para-presentar-planilla-de · https://acento.com.do/economia/que-es-la-planilla-del-personal-fijo-dgt-3-que-exige-el-ministerio-de-trabajo-9605458.html
