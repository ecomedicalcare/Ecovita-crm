# Plan de Configuraciones › Inteligencia (IA y APIs)

> **Estado: propuesta (29-nov-2026).** Carlos: la pestaña Inteligencia abarca las API y hay que hacerla ya; **Eco IA queda
> para el final** (`plan-asistente-ia.md`). Rondas `int-1` … `int-3`. Paridad con la pestaña «IA y APIs» de
> `configuracion.php` (acción `guardar_ia`). Área 6 de `plan-configuracion.md`.

## 1. Lo que tiene el PHP y ya usa Ecognia
Los módulos de Ecognia ya leen estas claves de configuración, pero **no hay pantalla para cambiarlas**:
| Bloque del PHP | Claves | Lo usa en Ecognia |
|---|---|---|
| Proveedor de IA y claves | `ia_proveedor` (Claude o Gemini), `anthropic_api_key`, `gemini_api_key`, `claude_modelo`, `gemini_modelo`, quitar clave | `pacs/ia/proveedor.ts`, `gastoexpress/ia.ts`, `evaluaciones/ia.ts` |
| PACS · Asistente radiológico | `pacs_ia_activa`, `pacs_ia_limite_diario` | PACS (sugerir y chat) |
| Gasto Express | `gx_ia_activa`, `gx_ia_texto`, `gx_ia_tope_dia` | Gasto Express (leer la foto, el audio o el texto) |
| Certificados · Traducción con Google | `google_translate_api_key`, quitar clave | Certificados (traducir) |
| Eco · la IA del CRM | personalidad, voz, ElevenLabs… | **Queda para Eco** (al final) |

## 2. La pantalla
- **Proveedor y claves:** tarjeta del proveedor activo (Claude o Gemini) y su modelo, con los modelos actuales de cada uno.
  Las claves son secretas: nunca salen a la pantalla ni a la bitácora («•••»), se guardan **cifradas** (AES-256-GCM, como
  el certificado e-CF) y se pueden quitar. Botón «Probar conexión», que da el diagnóstico en palabras (clave mala, sin
  saldo, modelo que no existe).
- **Por módulo:** interruptor y límites de PACS, Gasto Express, Evaluación médica y Certificados (traducción), cada uno con
  lo que hace y cuánto gastó.
- **Consumo:** llamadas y costo aproximado por módulo y por mes, con un tope mensual opcional que apaga la IA al llegar.
  Sale de una tabla nueva de uso.
- **Eco:** una tarjeta «Próximamente», con el enlace al plan. Sin botones que no hagan nada.
- Permiso `puede_cfg_ia` (ya existe en el catálogo). Lo de Eco usará `puede_cfg_asistente` cuando llegue.

## 3. Rondas
| Ronda | Contenido | Hecho cuando |
|---|---|---|
| **int-1** | Proveedor y claves cifradas, modelo, «Probar conexión», bitácora con antes y después (sin secretos) | Una clave real responde; una mala da un mensaje claro |
| **int-2** | Bloques por módulo (PACS, Gasto Express, Evaluación médica, Certificados con Google Translate) | Cada módulo respeta su interruptor y su límite |
| **int-3** | Consumo y tope mensual; aviso en la campanita al 80 % y al 100 % | Las cifras cuadran con las llamadas registradas |

## 4. Decisiones para Carlos
- **I1.** ¿Se deja Claude y Gemini como en el PHP, o se agrega un tercer proveedor? Recomendado: los dos, y dejar la puerta
  abierta para el modelo local de Eco (Ollama) cuando llegue.
- **I2.** ¿Tope mensual de gasto en IA? ¿De cuánto?
