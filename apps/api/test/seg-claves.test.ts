import { beforeEach, describe, expect, it, vi } from 'vitest';

/** seg-claves: las claves de Configuraciones van cifradas en la base y se siguen leyendo bien. Todo ficticio. */
const base = vi.hoisted(() => ({ filas: new Map<string, string>(), e: { ECF_CLAVE_CIFRADO: '', JWT_REFRESH_SECRET: 'jwt-ficticio' }, log: [] as unknown[] }));
vi.mock('../src/lib/env', () => ({ env: () => base.e }));
vi.mock('@/lib/pg', () => ({
  sel: (_s: string, p?: { c: string[] }) => Promise.resolve([...base.filas].filter(([k]) => !p || p.c.includes(k)).map(([clave, valor]) => ({ clave, valor, tipo: 'string' }))),
  uno: () => Promise.resolve(null),
  tx: (f: (c: unknown) => unknown) => f(null),
  ej: (_s: string, p: { clave: string; valor: string; antes?: string }) => {
    if (p.antes !== undefined && base.filas.get(p.clave) !== p.antes) return Promise.resolve(0);
    base.filas.set(p.clave, p.valor);
    return Promise.resolve(1);
  },
}));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: (...a: unknown[]) => { base.log.push(a); return Promise.resolve(); } }));
vi.mock('../src/modulos/configuracion/comun', async () => {
  const { recargarConfig } = await import('../src/modulos/acceso/config');
  return { olvidarTodo: recargarConfig, cfgPuede: () => true, err: (m: string) => new Error(m) };
});
import { cfgTexto, recargarConfig } from '../src/modulos/acceso/config';
import { ponerCfg } from '../src/modulos/configuracion/escribir';
import { protegerClaves } from '../src/modulos/configuracion/proteger';

const K = 'anthropic_api_key', CLAVE = 'sk-ficticia-123';
const guardar = (clave: string, valor: string) => ponerCfg({ uid: 1 } as never, 'ia', [{ clave, valor, tipo: 'string' }], 'prueba', {} as never);

beforeEach(() => {
  base.filas.clear(); base.log.length = 0;
  base.e = { ECF_CLAVE_CIFRADO: '', JWT_REFRESH_SECRET: 'jwt-ficticio' };
  recargarConfig();
});

describe('claves de Configuraciones cifradas', () => {
  it('al guardar queda cifrada, se lee igual y no va a la bitácora', async () => {
    await guardar(K, CLAVE);
    expect(base.filas.get(K)).toMatch(/^cif1:/);
    expect(base.filas.get(K)).not.toContain(CLAVE);
    expect(await cfgTexto(K)).toBe(CLAVE);
    expect(JSON.stringify(base.log)).not.toContain(CLAVE);
  });

  it('volver a guardar la misma no cuenta como cambio', async () => {
    await guardar(K, CLAVE);
    expect(await guardar(K, CLAVE)).toBe(0);
  });

  it('lo que no es secreto se guarda como siempre', async () => {
    await guardar('claude_modelo', 'modelo-x');
    expect(base.filas.get('claude_modelo')).toBe('modelo-x');
  });

  it('el arranque cifra las que estaban legibles, una sola vez, y no toca lo demás', async () => {
    base.filas.set(K, CLAVE).set('smtp_password', 'correo-ficticio').set('openai_api_key', '').set('claude_modelo', 'modelo-x');
    expect(await cfgTexto(K)).toBe(CLAVE);
    expect(await protegerClaves()).toBe(2);
    expect([...base.filas.values()].join()).not.toMatch(/ficticia|correo-ficticio/);
    expect(await cfgTexto(K)).toBe(CLAVE);
    expect(await cfgTexto('smtp_password')).toBe('correo-ficticio');
    expect(base.filas.get('claude_modelo')).toBe('modelo-x');
    expect(await protegerClaves()).toBe(0);
  });

  it('poner ECF_CLAVE_CIFRADO después no deja la clave ilegible, y el arranque la pasa a la nueva', async () => {
    await guardar(K, CLAVE);
    base.e.ECF_CLAVE_CIFRADO = 'propia-ficticia';
    recargarConfig();
    expect(await cfgTexto(K)).toBe(CLAVE);
    expect(await protegerClaves()).toBe(1);
    base.e.JWT_REFRESH_SECRET = 'otro-jwt';
    recargarConfig();
    expect(await cfgTexto(K)).toBe(CLAVE);
  });

  it('si no se puede abrir, sale vacía y no se borra de la base', async () => {
    await guardar(K, CLAVE);
    const antes = base.filas.get(K);
    base.e.JWT_REFRESH_SECRET = 'otro-jwt';
    recargarConfig();
    const aviso = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(await cfgTexto(K)).toBe('');
    expect(await protegerClaves()).toBe(0);
    expect(base.filas.get(K)).toBe(antes);
    expect(JSON.stringify(aviso.mock.calls)).not.toContain(CLAVE);
    aviso.mockRestore();
  });
});
