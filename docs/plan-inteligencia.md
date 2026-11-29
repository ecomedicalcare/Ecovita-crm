# Plan de Configuraciones › Inteligencia (IA)

> **Estado: propuesta (29-nov-2026).** Carlos: hay que hacerla ya; **Eco IA queda para el final**. Decisiones del 29-nov:
> las API salen a su propia área, **«API e Integraciones»** (`plan-integraciones.md`); se agrega **una tercera IA**; cada
> IA dice **cuánto queda** de su límite (`plan-asistente-ia.md` para Eco). Rondas `int-1` … `int-3`. Paridad con la
> pestaña «IA y APIs» de `configuracion.php` (acción `guardar_ia`). Área 6 de `plan-configuracion.md`.

## 1. Lo que tiene el PHP y ya usa Ecognia
Los módulos de Ecognia ya leen estas claves de configuración, pero **no hay pantalla para cambiarlas**:
| Bloque del PHP | Claves | Lo usa en Ecognia |
|---|---|---|
| Proveedor de IA y claves | `ia_proveedor` (Claude o Gemini), `anthropic_api_key`, `gemini_api_key`, `claude_modelo`, `gemini_modelo`, quitar clave | `pacs/ia/proveedor.ts`, `gastoexpress/ia.ts`, `evaluaciones/ia.ts` |
| PACS · Asistente radiológico | `pacs_ia_activa`, `pacs_ia_limite_diario` | PACS (sugerir y chat) |
| Gasto Express | `gx_ia_activa`, `gx_ia_texto`, `gx_ia_tope_dia` | Gasto Express (leer la foto, el audio o el texto) |
| Certificados · Traducción con Google | `google_translate_api_key`, quitar clave | Certificados (traducir). **Se muda a API e Integraciones** |
| Eco · la IA del CRM | personalidad, voz, ElevenLabs… | **Queda para Eco** (al final) |

## 1b. Tres proveedores
| IA | Para qué es buena | Nota |
|---|---|---|
| **Claude** (Anthropic) | Redactar, informes médicos, razonar con cuidado | Ya está |
| **Gemini** (Google) | Leer fotos y documentos (Gasto Express), nivel gratis generoso | Ya está |
| **GPT** (OpenAI), la tercera | Muy buena en general, fuerte leyendo imágenes y audio, la más conocida | **Nueva.** Se usa igual que las otras dos: una clave y un modelo |

- Se elige **una principal** y, si se quiere, **una de respaldo**: si la principal falla o se queda sin saldo, la otra
  contesta sola (como el cambio automático de proveedor del correo, hub-3).
- Cada módulo puede usar una IA distinta (por ejemplo, Gemini para Gasto Express y Claude para PACS).
- No se usa una IA con servidores en países sin protección de datos adecuada (por ejemplo, DeepSeek), por la Ley 172-13,
  art. 80: hay datos de salud.

## 1c. «¿Cuánto me queda?» de cada IA
Ningún proveedor da el saldo exacto de la misma forma, así que se combinan tres medidas en la tarjeta de cada IA:
1. **Lo que mide Ecognia:** cada llamada guarda los tokens y el costo (precio por modelo en una tabla editable). Muestra
   lo gastado hoy y en el mes, por módulo.
2. **Tu saldo o tu tope:** al recargar crédito en el proveedor se anota el monto (o se pone un tope mensual). Ecognia
   resta lo gastado y muestra **«te quedan ~US$X (≈ N días al ritmo actual)»**, con una barra y un aviso en la campanita al
   80 % y al 100 %. Al llegar al tope, esa IA se pausa y entra la de respaldo.
3. **Lo que dice el proveedor:**
   - **Claude y GPT:** con una clave de administrador opcional, Ecognia lee cada día el costo real del proveedor (Usage &
     Cost API de Anthropic, Costs API de OpenAI) y lo compara con su propia cuenta.
   - **Gemini:** no tiene API de saldo. Solo la medida de Ecognia y el aviso cuando Google responde «sin cuota» (error 429),
     con el enlace a Google AI Studio.
   - **Las tres:** «Probar conexión» muestra el límite por minuto que queda en ese momento (cabeceras del proveedor).

## 2. La pantalla
- **Proveedores y claves:** una tarjeta por IA (Claude, Gemini y GPT) con su modelo, si es principal o de respaldo, y su
  barra de «cuánto queda» (§1c), con los modelos actuales de cada uno.
  Las claves son secretas: nunca salen a la pantalla ni a la bitácora («•••»), se guardan **cifradas** (AES-256-GCM, como
  el certificado e-CF) y se pueden quitar. Botón «Probar conexión», que da el diagnóstico en palabras (clave mala, sin
  saldo, modelo que no existe).
- **Por módulo:** interruptor, IA elegida y límites de PACS, Gasto Express y Evaluación médica, cada uno con lo que hace y
  cuánto gastó.
- **Consumo:** llamadas y costo aproximado por módulo y por mes, con un tope mensual opcional que apaga la IA al llegar.
  Sale de una tabla nueva de uso.
- **Eco:** una tarjeta «Próximamente», con el enlace al plan. Sin botones que no hagan nada.
- Permiso `puede_cfg_ia` (ya existe en el catálogo). Lo de Eco usará `puede_cfg_asistente` cuando llegue.

## 3. Rondas
| Ronda | Contenido | Hecho cuando |
|---|---|---|
| **int-1** | Proveedor y claves cifradas, modelo, «Probar conexión», bitácora con antes y después (sin secretos) | Una clave real responde; una mala da un mensaje claro |
| **int-2** | GPT (OpenAI) como tercera IA; principal y respaldo; IA por módulo (PACS, Gasto Express, Evaluación médica) | Cada módulo respeta su interruptor, su IA y su límite; si la principal falla, contesta la de respaldo |
| **int-3** | «¿Cuánto me queda?» (§1c): medida propia, saldo o tope, costo real del proveedor con clave de administrador, avisos al 80 % y 100 % | Las cifras cuadran con las del proveedor (Claude y GPT) |

## 4. Decisiones para Carlos
- **I1 (respondida, 29-nov):** se agrega una tercera IA. Recomendada: **GPT de OpenAI**.
- **I2 (respondida, 29-nov):** **tope mensual por cada IA**, prudente, porque se usará para informes médicos y luego para
  Eco. Topes de fábrica (editables, y se revisan con los precios del día en int-1):
  - **Claude:** US$40 al mes. Un informe de PACS con sugerencia usa unos pocos miles de tokens, así que alcanza para
    cientos de informes.
  - **Gemini:** US$10, casi todo Gasto Express (tiene nivel gratis).
  - **GPT:** US$10.
  - Con el aviso al 80 % y la pausa al 100 %. Eco tendrá su propio tope cuando llegue, para no comerse el de los informes.
- **I3 (respondida, 29-nov):** **Claude es la principal.** Gemini de respaldo; GPT disponible por módulo.
- **I4 (respondida, 29-nov):** sí a US$60 al mes, y el tope **se edita por cada IA** en su tarjeta (Configuraciones ›
  Inteligencia), con historial en la bitácora.
