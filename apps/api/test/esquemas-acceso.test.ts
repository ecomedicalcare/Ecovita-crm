import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { exigirEsquema, leerCon } from '../src/lib/esquema';
import { dispositivoSchema, entrarLlaveSchema, externoSchema, llavesSchema, loginSchema, perfil2faSchema, registroSchema, restablecerSchema, sesionesSchema } from '../src/modulos/acceso/esquemas';

/** N3-03: lo que llega a las cuentas y a lo público pasa por un esquema antes de usarse. */
const API = path.join(__dirname, '../src/app/api');
const rutas = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? rutas(path.join(dir, e.name)) : e.name === 'route.ts' ? [path.join(dir, e.name)] : []);
const malo = { status: 400, codigo: 'datos_invalidos' };
const falla = (f: () => unknown) => { try { f(); } catch (e) { return e; } return null; };

describe('cuentas: el cuerpo pasa por un esquema', () => {
  it('ninguna ruta de acceso ni de Mi perfil lee el cuerpo sin esquema', () => {
    const sueltas = ['auth', 'perfil'].flatMap((d) => rutas(path.join(API, d))).filter((f) => {
      const s = readFileSync(f, 'utf8');
      return /req\.json\(|leerObjeto\(|cuerpo\(req\)/.test(s) && !/[sS]chema\.safeParse\(/.test(s);
    });
    expect(sueltas.map((f) => path.relative(API, f))).toEqual([]);
  });
  it('lo que manda la pantalla pasa igual que antes', () => {
    expect(exigirEsquema(loginSchema, { usuario: ' ana ', password: ' x ', captcha: 't' })).toEqual({ usuario: 'ana', password: ' x ', captcha: 't' });
    expect(exigirEsquema(loginSchema, {})).toEqual({ usuario: '', password: '', captcha: '' });
    expect(exigirEsquema(restablecerSchema, { t: 'a', invitacion: 'true', password: 'p', password2: null })).toEqual({ t: 'a', invitacion: false, password: 'p', password2: '' });
    expect(exigirEsquema(perfil2faSchema, { accion: 'iniciar' })).toEqual({ accion: 'iniciar' });
    expect(exigirEsquema(sesionesSchema, { accion: 'renombrar', id: 'f1', nombre: 'Caja' })).toEqual({ accion: 'renombrar', id: 'f1', nombre: 'Caja' });
    expect(exigirEsquema(llavesSchema, { accion: 'quitar', id: 7 })).toEqual({ accion: 'quitar', id: 7 });
    expect(exigirEsquema(externoSchema, { accion: 'desvincular', proveedor: 'google', password: 'p' }).accion).toBe('desvincular');
  });
  it('rechaza otro tipo, lo demasiado largo y las acciones que no existen', () => {
    expect(falla(() => exigirEsquema(loginSchema, { usuario: { $ne: 1 }, password: 'x' }))).toMatchObject(malo);
    expect(falla(() => exigirEsquema(loginSchema, { usuario: 'a', password: 'x'.repeat(1001) }))).toMatchObject(malo);
    expect(falla(() => exigirEsquema(perfil2faSchema, { accion: 'borrar' }))).toMatchObject({ ...malo, message: 'Acción no válida.' });
    expect(falla(() => exigirEsquema(externoSchema, { proveedor: 'google' }))).toMatchObject({ ...malo, message: 'Acción no válida.' });
    expect(falla(() => exigirEsquema(entrarLlaveSchema, { accion: 'entrar', reto: 'r' }))).toMatchObject(malo);
  });
  it('un equipo mal escrito no cuenta como «olvidar todos»', () => {
    expect(exigirEsquema(dispositivoSchema, { id: null })).toEqual({ id: null });
    expect(falla(() => exigirEsquema(dispositivoSchema, { id: 'abc' }))).toMatchObject(malo);
  });
  it('los campos de más no siguen', async () => {
    const req = new Request('http://localhost/x', { method: 'POST', body: JSON.stringify({ nombre: 'Ana', rol: 'superadmin' }) });
    expect(await leerCon(req, registroSchema)).not.toHaveProperty('rol');
  });
});
