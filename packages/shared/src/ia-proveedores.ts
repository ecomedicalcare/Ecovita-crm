/**
 * ia-inf-1 (plan-informe-pacs §C3): proveedores de IA de Configuraciones › Inteligencia › IA y APIs. Claude es el de
 * fábrica; ChatGPT (OpenAI) y Gemini son opcionales. Las claves viven solo en el servidor (CFG_SECRETOS) y el modelo se
 * puede escribir a mano: las sugerencias son solo atajos.
 */
export type ProveedorIa = 'claude' | 'openai' | 'gemini';

export interface DefProveedorIa {
  k: ProveedorIa; t: string; empresa: string; clave: string; modelo: string; modeloDef: string;
  sugeridos: readonly string[]; consola: string; nota: string;
}

export const PROVEEDORES_IA: readonly DefProveedorIa[] = [
  { k: 'claude', t: 'Claude', empresa: 'Anthropic', clave: 'anthropic_api_key', modelo: 'claude_modelo', modeloDef: 'claude-opus-5-5',
    sugeridos: ['claude-opus-5-6', 'claude-opus-5-5', 'claude-sonnet-5-6', 'claude-haiku-5-5'], consola: 'platform.claude.com',
    nota: 'Recomendado: el más preciso para informes y el único que también lee documentos en Evaluación y Gasto Express.' },
  { k: 'openai', t: 'ChatGPT', empresa: 'OpenAI', clave: 'openai_api_key', modelo: 'openai_modelo', modeloDef: 'gpt-5',
    sugeridos: ['gpt-5', 'gpt-5-mini'], consola: 'platform.openai.com',
    nota: 'Solo para el asistente del informe de PACS; Evaluación y Gasto Express siguen con Claude o Gemini.' },
  { k: 'gemini', t: 'Gemini', empresa: 'Google', clave: 'gemini_api_key', modelo: 'gemini_modelo', modeloDef: 'gemini-2.5-flash',
    sugeridos: ['gemini-2.5-pro', 'gemini-2.5-flash'], consola: 'aistudio.google.com', nota: 'Económico; también lee documentos.' },
];

export const proveedorIa = (k: unknown): DefProveedorIa => PROVEEDORES_IA.find((p) => p.k === k) ?? PROVEEDORES_IA[0]!;
export const CLAVES_IA = PROVEEDORES_IA.map((p) => p.clave);
