import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { ipDeEncabezados } from '../src/lib/ip';
import { hashPassword, necesitaRehash, verificarPassword } from '../src/lib/auth/password';
import { middleware } from '../src/middleware';

/** Tanda S1 de la auditoría del 27-dic-2026 (seguridad y servidor). */
describe('SEG-L-001 · IP real del visitante', () => {
  it('toma la última IP (la que agrega iisnode) y no la que escribe el visitante', () => {
    expect(ipDeEncabezados('1.1.1.1, 203.0.113.7', [])).toBe('203.0.113.7');
  });
  it('salta los proxies de confianza y descarta lo que no es una IP', () => {
    expect(ipDeEncabezados('9.9.9.9, 203.0.113.7, 173.245.48.10', ['173.245.48.0/20'])).toBe('203.0.113.7');
    expect(ipDeEncabezados('203.0.113.7, basura', [])).toBe('203.0.113.7');
    expect(ipDeEncabezados('203.0.113.7:5123', [])).toBe('203.0.113.7');
    expect(ipDeEncabezados('::ffff:10.0.0.4', [])).toBe('10.0.0.4');
  });
  it('sin encabezado usa el respaldo solo si es una IP', () => {
    expect(ipDeEncabezados(null, [], '10.0.0.5')).toBe('10.0.0.5');
    expect(ipDeEncabezados(null, [], 'x')).toBeNull();
  });
});

describe('LAT-001 · bcrypt en hilo aparte, mismas claves', () => {
  it('genera $2y$ costo 12 y lo verifica; rechaza la clave mala', async () => {
    const h = await hashPassword('Clave-ficticia-1');
    expect(h.startsWith('$2y$12$')).toBe(true);
    expect(necesitaRehash(h)).toBe(false);
    expect(await verificarPassword('Clave-ficticia-1', h)).toBe(true);
    expect(await verificarPassword('otra', h)).toBe(false);
  }, 20_000);
  it('varios a la vez no bloquean el hilo principal', async () => {
    const h = await hashPassword('x');
    let vueltas = 0;
    const t = setInterval(() => vueltas++, 5);
    await Promise.all([1, 2, 3].map(() => verificarPassword('x', h)));
    clearInterval(t);
    expect(vueltas).toBeGreaterThan(3);
  }, 20_000);
});

const pedir = (ruta: string, init: { method?: string; headers?: Record<string, string> } = {}) =>
  middleware(new NextRequest(`http://ecognia.test${ruta}`, { method: init.method ?? 'GET', headers: { host: 'ecognia.test', ...init.headers } }));

describe('SEG-L-002 · nada se escribe desde otro sitio', () => {
  it('rechaza el login enviado desde otra página', async () => {
    expect(pedir('/api/auth/login', { method: 'POST', headers: { origin: 'https://malo.test', 'content-type': 'application/json' } }).status).toBe(403);
    expect(pedir('/api/auth/login', { method: 'POST', headers: { 'sec-fetch-site': 'cross-site', 'content-type': 'application/json' } }).status).toBe(403);
  });
  it('rechaza el login que no es JSON (formulario text/plain)', () => {
    expect(pedir('/api/auth/login', { method: 'POST', headers: { origin: 'http://ecognia.test', 'content-type': 'text/plain' } }).status).toBe(415);
  });
  it('deja pasar el mismo sitio, las lecturas y las rutas públicas', () => {
    expect(pedir('/api/auth/login', { method: 'POST', headers: { origin: 'http://ecognia.test', 'content-type': 'application/json' } }).status).toBe(200);
    expect(pedir('/api/pacientes/listar', { headers: { origin: 'https://malo.test' } }).status).toBe(200);
    expect(pedir('/api/publico/cita', { method: 'POST', headers: { origin: 'https://web.clinica.test' } }).status).toBe(200);
  });
});

describe('SEG-C-002 · la API no se guarda en cachés', () => {
  it('Cache-Control no-store y Vary: Origin por defecto', () => {
    const r = pedir('/api/auth/me');
    expect(r.headers.get('cache-control')).toBe('no-store, private');
    expect(r.headers.get('vary')).toBe('Origin');
  });
});
