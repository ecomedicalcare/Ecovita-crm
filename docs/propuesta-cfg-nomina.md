# Propuesta cfg-nom · La configuración de Nómina pasa a Configuraciones (16-dic-2026)

> **Aprobada por Carlos el 16-dic-2026** («Apruebo lo recomendado»). Construida en `modulo/cfg-nom`.

Carlos (16-dic): «todo lo que se configura del módulo debe estar en Configuraciones, en su pestaña de Nómina, con lo del
ponche y todo lo demás».

## Lo que hay hoy
Los ajustes de Nómina están repartidos dentro del módulo:
- La pestaña **Parámetros** junta:
  - conceptos y sus cuentas;
  - formato del banco;
  - formatos de las declaraciones;
  - reglas del ponche;
  - relojes;
  - reglas de ley con la escala del ISR.
- La pestaña **Estructura** tiene departamentos, cargos con su escala salarial y centros de costo.
- **Ponche › Horarios** mezcla los turnos y las sedes (ajustes) con «Quién trabaja cuándo» (operación del día a día).

En el Centro de configuración, Nómina no aparece.

## Decisiones (con la recomendada)

| # | Tema | Recomendado |
|---|---|---|
| C1 | **Área nueva** | Una tarjeta **«Nómina y personal»** en el Centro de configuración, con el ícono y el color de Nómina, entre Finanzas e Inteligencia. Aparece también en el buscador de ajustes. |
| C2 | **Secciones** (PestanasGoo) | 1. **Reglas de ley**: TSS, ISR con su escala y salario mínimo por categoría. 2. **Conceptos**: ingresos y descuentos con su cuenta contable. 3. **Estructura**: departamentos, cargos con su escala y centros de costo. 4. **Banco y declaraciones**: formato del archivo del banco y formatos de la TSS y la DGII. 5. **Ponche: turnos y sedes**. 6. **Ponche: reglas**: tolerancias, tardanzas y kiosco. 7. **Relojes**: los relojes, su llave y el código de cada persona. |
| C3 | **Se mueve, no se copia** | Cada ajuste vive en **un solo lugar**: en Configuraciones. En Nómina se quitan las pestañas **Parámetros** y **Estructura**, que pasan de 11 a 9. Ponche › Horarios queda solo con «Quién trabaja cuándo». Un enlace viejo (`/nomina?pestana=parametros`) lleva a su sección nueva. |
| C4 | **Acceso desde Nómina** | En el encabezado de Nómina se agrega un botón **«Configurar»** (ícono de engranaje). Lleva a Configuraciones › Nómina y solo lo ve quien puede configurarla. |
| C5 | **Permisos** | No se crea ningún permiso. Cada sección usa el permiso que ya tiene:<br>• ve las secciones quien ve Nómina;<br>• las reglas de ley las cambia quien aprueba la nómina;<br>• conceptos, estructura, banco y declaraciones, quien edita la nómina;<br>• el ponche y los relojes, quien gestiona el ponche.<br>Sin el permiso de cambiar, la sección se ve en solo lectura. Sin ver Nómina, sale la tarjeta «No tienes permiso» de siempre. |
| C6 | **Honorarios** | La tabla de la clínica y los acuerdos por médico **se quedan en Nómina › Honorarios**. Son acuerdos con fecha y versiones, no ajustes del sistema. |
| C7 | **Sin cambios de lógica** | Se mueven las mismas pantallas, con sus mismos datos, botones y bitácora. No hay migración de base de datos ni rutas nuevas de la API. |

## Orden
**cfg-nom** es una sola ronda. hon-1b, el simulador, sigue justo después; hon-1a ya está hecho y guardado en GitHub.
