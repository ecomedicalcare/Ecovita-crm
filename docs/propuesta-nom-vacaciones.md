# Propuesta nom-8v · Vacaciones, licencias y permisos

Estado: **aprobada por Carlos el 15-dic-2026 («Apruebo lo recomendado», D1–D8) y construida en `modulo/nom-vac`.** Plan:
[`plan-nomina.md`](plan-nomina.md), fila «nom-6 Vacaciones y licencias» (en las ramas se llamará **nom-8v**, porque
las etiquetas nom-6 y nom-7d ya se usaron). Antes: nom-7d (declaraciones).

## 1. Qué entra
- **Saldo de vacaciones** de cada empleado según su antigüedad, calculado solo, con lo tomado y lo que le queda.
- **Solicitudes** de vacaciones, licencias y permisos, con aprobación por otra persona y su historial.
- **Pago de las vacaciones** en la quincena: el salario de los días va antes de que las disfrute.
- **Licencias** con o sin subsidio del SFS (enfermedad, maternidad) y las del Código de Trabajo (matrimonio, fallecimiento, paternidad).
- **Permisos** por horas o por días, con o sin goce de sueldo; el sin goce descuenta en la quincena.
- **Agenda:** si el empleado es médico, lo aprobado bloquea su agenda.
- **TSS:** las licencias aprobadas pasan solas a las novedades de la TSS del mes (nom-7d).
- No entra: el autoservicio del empleado (rrhh-1), la liquidación al salir (nom-8) ni el ponche (pon-1 a pon-4).

## 2. Reglas de ley (con su fuente; lo «◐» está por confirmar en el texto oficial)
| Tema | Regla | Fuente |
|---|---|---|
| Vacaciones | 14 días laborables con salario tras 1 año continuo; 18 tras 5 años | CT art. 177 |
| Primer año | Más de 5 meses sin cumplir el año: proporcional, de 6 a 12 días (5 meses = 6 … 11 meses = 12) | CT art. 180 |
| Pago | El salario de las vacaciones se paga a más tardar el día antes de empezarlas | CT art. 181 |
| Enfermedad común | Subsidio del SFS desde el 4.º día, hasta 26 semanas: 60 % ambulatorio y 40 % hospitalizado, sobre el salario cotizable promedio de 6 meses; lo paga la SISALRIL | Reglamento CNSS, Ley 87-01 art. 131 |
| Maternidad | 14 semanas con subsidio del SFS | ◐ CT y Ley 87-01 |
| Matrimonio, fallecimiento, paternidad | 5, 3 y 2 días con salario | ◐ CT art. 54 |

Hay una diferencia entre fuentes: algunas dicen que tras 5 años se **descansan** 14 días y se **pagan** 18; otras, que
se descansan 18. Propongo dejarlo como parámetro con vigencia (como los de la TSS) para que usted o su contador lo fijen.

## 3. Decisiones para Carlos (lo recomendado va primero)
| # | Pregunta | Recomendado | Otra opción |
|---|---|---|---|
| D1 | Días por antigüedad | **Parámetros con vigencia**: 14 tras 1 año, 18 tras 5, la escala del primer año, y «días de descanso» y «días de pago» por separado | Fijos en el código |
| D2 | ¿Se acumulan los días no tomados? | **Sí, por período**: cada aniversario abre un período nuevo; el saldo viejo se ve y avisa al vencer el año siguiente | Se pierden al año |
| D3 | ¿Cómo se cuentan los días? | **Laborables**: no cuentan domingos ni los feriados de la Agenda; el sábado según el horario del centro | Días corridos |
| D4 | Pago de las vacaciones | **En la quincena anterior al inicio**, como línea «Vacaciones» con el salario de esos días (CT art. 181) | Pago aparte el mismo día |
| D5 | Licencia con subsidio del SFS | **El centro paga lo que no cubre el SFS** (los 3 primeros días y la diferencia, si quiere); el subsidio que llega de la SISALRIL se registra al cobrarlo | El centro paga todo y no registra el subsidio |
| D6 | Permisos sin goce | **Descuentan en la quincena** los días u horas, con el salario diario (÷ 23.83) | Solo se anotan |
| D7 | Aprobación | **Otra persona con `puede_aprobar_nomina`**; nadie aprueba lo suyo; anular una aprobada pide nota y la quita de la Agenda | Aprueba quien la registra |
| D8 | Agenda | **Si el empleado es médico, lo aprobado crea su ausencia** (la Agenda ya no ofrece sus horarios esos días); si ya tiene citas, se avisa con la lista antes de aprobar | Solo un aviso, sin bloquear |

## 4. Datos (migración 107)
- `nomina.ausencias`: empleado, tipo (`vacaciones`, `enfermedad`, `maternidad`, `matrimonio`, `fallecimiento`,
  `paternidad`, `permiso`), desde, hasta, horas (permisos por horas), días laborables, con goce o sin goce, subsidio
  esperado y cobrado, estado (`pendiente`, `aprobada`, `rechazada`, `anulada`), nota, quién la pidió, aprobó o anuló,
  la ausencia del médico que creó (D8) y la quincena donde se pagó o descontó, `deleted_at`.
- Parámetros nuevos en `nomina.parametros` (con vigencia): días de vacaciones por tramo y la escala del primer año.
- El saldo no se guarda: se calcula del ingreso y de lo aprobado, para que nunca se descuadre.

## 5. Pantallas
- **Pestaña Ausencias** (en el celular, «Ausencias»): calendario del mes con quién está fuera, y la lista de solicitudes
  con filtros (pendientes, aprobadas, por tipo). «Nueva ausencia» abre el formulario con el saldo del empleado a la
  vista y los días laborables contados solos.
- **Ficha del empleado:** el saldo de vacaciones por período y su historial.
- **Quincena:** las líneas «Vacaciones» y «Permiso sin goce» con su explicación; un aviso si una ausencia pendiente cae
  en la quincena.

## 6. Pruebas
- shared: los días por antigüedad (4, 5, 11 meses; 1, 4 y 5 años), los días laborables con feriados, el salario de los
  días de vacaciones y el descuento del permiso sin goce.
- API: no se aprueba lo propio, el saldo no se pasa (con aviso), la ausencia del médico se crea y se quita al anular,
  las líneas llegan a la quincena.
- Antes de cerrar: `guardian-espaciado`, `probador-botones` y `escritor-pruebas-modulo`.

## 7. Fuentes consultadas
- [Cálculo de vacaciones en RD 2026 (Alegra)](https://blog.alegra.com/republica-dominicana/calculo-de-vacaciones-empresa/)
- [Guía sobre las vacaciones laborales (Hoy)](https://hoy.com.do/economia/guia-clara-sobre-vacaciones-laborales-en-rd_1063494.html)
- [¿Cómo calculo las vacaciones de mis empleados? (Impulsa Popular)](https://impulsapopular.com/legal/como-calculo-las-vacaciones-de-mis-empleados/)
- [Reglamento sobre el Subsidio por Enfermedad Común (CNSS)](https://wp.cnss.gob.do/wp-content/uploads/2025/01/Reglamento-sobre-el-Subsidio-por-Enfermedad-Comn.pdf)
- [Subsidios por enfermedad común (Pellerano & Herrera)](https://phlaw.com/es/subsidios-por-enfermedad-comun/)
