# Plan · Eco «modo Jarvis»: IA propia, local y autónoma

> **Estado: anotado, no se construye todavía.** Pedido de Carlos (21-nov-2026): Eco tiene que ser **como Jarvis**: que
> entienda por voz, recuerde, busque en lo que sabe, maneje archivos y proyectos, ayude con código e investigación,
> automatice tareas y conteste hablando. Y sobre todo, que sea **una IA propia, local y autónoma**, armada con proyectos
> de código abierto de GitHub. La referencia es la guía «Build your own Jarvis OS» (Claude Code + Obsidian + Whisper +
> Kokoro + skills + dashboard), pero solo **como lista de funciones**. Aquí se adapta a Ecognia y a sus reglas
> (`plan-asistente-ia.md` §2). Se construye en las fases de Eco, al final de la migración.

## 1 · Qué cambia respecto al plan de Eco
| Tema | Plan de Eco (hasta hoy) | Con el modo Jarvis |
|---|---|---|
| Dónde piensa | Claude en la nube (SDK oficial) | **Primero un modelo local** en un servidor propio con GPU. Claude solo para lo difícil y solo si Carlos lo permite por ruta |
| Datos de pacientes | Lo mínimo, enviado al proveedor | **No salen del centro** cuando responde el modelo local. Ese es el mayor beneficio para la Ley 172-13 |
| Memoria | Bitácora y conversación | **Memoria a largo plazo** (hechos, preferencias, proyectos, notas) con búsqueda por significado |
| Voz | Voz del CRM / ElevenLabs | **Voz local**: Whisper (oído), Kokoro (habla) y palabra de activación «Eco» |
| Autonomía | Responde y propone; las acciones se confirman | **Agente con plan**: divide una meta en pasos, usa herramientas, se revisa y avisa. Siempre dentro de los permisos y con confirmación en lo que cambia datos |
| Skills | Herramientas por módulo | Las mismas herramientas + **skills** (instrucciones + herramientas + permisos) que se agregan sin reconstruir a Eco |

**No cambia:**
- Eco nunca hace más de lo que puede hacer quien lo usa.
- Leer es libre y cambiar algo se confirma.
- Todo queda en la bitácora.
- Borrar datos clínicos, cambiar permisos o firmar: nunca.
- En GitHub abre *issues* y PR, pero nunca fusiona.

## 2 · Las 5 piezas (guía Jarvis → Ecognia)
| Paso de la guía | En Ecognia | Proyectos de GitHub candidatos (verificar licencia y estado al construir) |
|---|---|---|
| **1 · Cerebro** | Servicio `eco` de la API con un **proveedor de modelos intercambiable**: `local` (servidor propio) o `nube` (Claude). Se elige por ruta y por sensibilidad del dato | [Ollama](https://github.com/ollama/ollama) (lo más simple; ya previsto en el Hub) · [llama.cpp](https://github.com/ggml-org/llama.cpp) · [vLLM](https://github.com/vllm-project/vllm) (varios usuarios a la vez). Modelos abiertos con buen uso de herramientas: familia **Qwen** (8B–14B en equipos modestos, ~32B con 24 GB de VRAM), GLM, Hermes y Mistral Small. Se elige con nuestras pruebas, no con rankings |
| **2 · Memoria** (Obsidian en la guía) | **En PostgreSQL con `pgvector`**, en el mismo servidor y base: esquema `eco` con hechos, notas, resúmenes y embeddings. No se monta otra base (regla del Hub). Las carpetas de la guía son tipos de memoria: personal, proyectos, notas diarias, tareas importantes, conocimiento | [pgvector](https://github.com/pgvector/pgvector) · ideas de [Letta/MemGPT](https://github.com/letta-ai/letta) y [mem0](https://github.com/mem0ai/mem0) (qué recordar, resumir, olvidar). **Obsidian opcional**, solo para notas personales de Carlos (no clínicas), con exportar/importar en Markdown |
| **3 · Voz** | Esfera de Eco en el CRM: micrófono, palabra de activación configurable y respuesta hablada. Todo en el servidor local; el audio no se guarda | [faster-whisper](https://github.com/SYSTRAN/faster-whisper) o [whisper.cpp](https://github.com/ggml-org/whisper.cpp) · [Kokoro](https://github.com/hexgrad/kokoro) (comprobar la calidad de sus voces en español; si no convence, [Piper](https://github.com/rhasspy/piper) o ElevenLabs en la nube) · [openWakeWord](https://github.com/dscripka/openWakeWord) para «Eco» |
| **4 · Skills** | Carpeta de skills de Eco con el mismo formato que `ecovita-skills` (SKILL.md + herramientas + permiso `puede_*` + nivel leer/proponer/actuar). Se cargan en caliente y se prueban antes de activarse | Las 6 de la guía, adaptadas (§3) · herramientas expuestas como **servidor MCP** ([modelcontextprotocol/servers](https://github.com/modelcontextprotocol/servers) como referencia) |
| **5 · Interfaz** | Módulo **Eco** del CRM con el kit: chat, micrófono, tareas, buscador de memoria, panel de skills y estado del sistema (modelo, GPU, colas, costo). Claro/oscuro, celular a escritorio, Personalizar | [Open WebUI](https://github.com/open-webui/open-webui) solo como **referencia de funciones**. El diseño es el del kit (regla de Carlos) |

**Referencias de agentes «Jarvis» locales** (para estudiar, no para copiar tal cual):
- [Ollama Agent Harness](https://github.com/Bradliebs/ollama-agent-harness): agente líder que planea y reparte en subagentes, permisos, interfaz web, voz y resumen diario.
- [local-agent](https://pkg.go.dev/github.com/abdul-hamid-achik/local-agent): agente de terminal con Ollama, MCP y memoria entre sesiones.
- [OpenHands](https://github.com/All-Hands-AI/OpenHands): agente de código autónomo que trabaja en un entorno aislado.

## 3 · Skills iniciales de Eco (las 6 de la guía, versión centro médico)
| Skill | Qué hace en Ecognia | Nivel máximo |
|---|---|---|
| **Investigación** | Busca y resume guías clínicas, normas DGII/MSP y artículos (PubMed), siempre con la fuente | Leer |
| **Productividad** | Ordena tareas y prioridades del usuario y del equipo; resume el día (Tareas, Agenda) | Actuar (crear tarea, con confirmación) |
| **Archivos** | Busca y ordena documentos del CRM (adjuntos, PDF, plantillas) **con los mismos permisos**; nunca archivos clínicos públicos | Proponer |
| **Código** | Centinela: lee el repo, corre pruebas en un **entorno aislado**, abre *issue*/PR. Nunca fusiona ni despliega | Proponer (PR) |
| **Conocimiento** | Recupera lo guardado en la memoria y el «manual del CRM» | Leer |
| **Automatización** | Tareas repetitivas aprobadas (recordatorios, informes, limpiezas) desde una **lista autorizada** por Carlos, con su horario | Actuar (solo lo de la lista) |

## 4 · Autonomía con control (el bucle de Eco)
1. **Meta** (escrita, hablada o programada) → Eco arma un **plan** de pasos visible.
2. Cada paso usa una herramienta o skill. **Leer** se ejecuta. **Proponer** deja un borrador. **Actuar** pide «Sí, hazlo», salvo la lista autorizada.
3. **Se revisa a sí mismo**: comprueba el resultado contra la meta y reintenta o pide ayuda.
4. **Trabajos de fondo** con la cola y el programador del Hub (Redis + BullMQ): chequeo diario, informes, seguimiento de pendientes.
5. **Límites**: pasos máximos por meta, tiempo y costo, interruptor general, y modo «solo observar» para estrenar cada skill.
6. **Código** solo en un entorno aislado (contenedor sin acceso a la base de producción ni a claves).

## 5 · Servidor local (decisión de Carlos)
El hosting actual del CRM no puede correr modelos. Hace falta un equipo propio en el centro o un servidor con GPU:

| Opción | Para qué alcanza |
|---|---|
| PC con GPU de 12–16 GB de VRAM | Modelo ~8–14B, voz y memoria; un par de usuarios a la vez |
| PC con GPU de 24 GB (o 2 GPU) | Modelo ~32B con buen uso de herramientas; equipo completo |
| Mac con chip M y 32–64 GB de memoria unificada | Silencioso y de bajo consumo; buena opción para empezar |
| Servidor con GPU alquilado | Sin comprar equipo, pero los datos salen del centro (requiere contrato y cifrado) |

La API de Ecognia llama a ese servidor por una **red privada** (VPN/túnel), nunca abierto a internet.

## 6 · Orden de construcción (como pide la guía: de a uno y probando)
| Paso | Entrega | Prueba antes de seguir |
|---|---|---|
| J0 | Proveedor de modelos intercambiable en E0 (`local`/`nube`) + servidor local con Ollama | Mismas preguntas de prueba en local y en Claude; medir aciertos, tiempo y costo |
| J1 | **Texto primero**: chat de Eco con herramientas de leer (E1) usando el modelo local | Conjunto de preguntas reales sin datos de pacientes |
| J2 | Memoria (`pgvector`): guardar solo cuando el usuario lo pide o lo aprueba; buscar y olvidar | Recupera lo correcto y nunca mezcla usuarios |
| J3 | Voz local: Whisper + Kokoro + palabra «Eco» | Español dominicano real, ruido de consultorio |
| J4 | Skills cargables y panel de skills | Cada skill en «solo observar» antes de activarla |
| J5 | Autonomía: plan, cola, trabajos programados, entorno aislado para código | Límites, bitácora y confirmaciones funcionando |
| J6 | Interfaz completa del módulo Eco (estado del sistema, memoria, tareas) | `critique` + `audit` + `polish` (Impeccable) y auditoría del kit |

Encaja con las fases de `plan-asistente-ia.md` §8: J0–J1 van con E0–E1, J2–J4 con E1–E2, J5 con E5 y E7, y J6 cierra E1.

## 7 · Decisiones de Carlos (cuando se construya)
1. Equipo local: comprar (qué GPU) o alquilar; dónde se instala y quién lo mantiene.
2. Qué rutas pueden ir a Claude en la nube (y con qué datos) y cuáles quedan 100 % locales.
3. Modelo local inicial (tras las pruebas J0).
4. Voz: Kokoro/Piper local o ElevenLabs; la palabra de activación.
5. ¿Obsidian para tus notas personales o todo dentro del CRM?
6. Lista de tareas que Eco puede hacer solo (automatización autorizada) y sus horarios.

**Citas por WhatsApp (10-dic-2026):** la reserva, el cambio y la cancelación automáticos por WhatsApp los hace la
Recepcionista IA con las reglas que ya existen (`/reservar` y «Mi cita»). Lo pendiente y la decisión sobre el estado de una
cita cambiada están en `plan-recepcionista-ia.md` §7.
