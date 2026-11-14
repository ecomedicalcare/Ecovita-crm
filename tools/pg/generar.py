#!/usr/bin/env python3
"""Genera las migraciones PostgreSQL (sql/pg/NNN-*.sql) y los mapas de copia (apps/api/.../mapas/gen/*.ts) de las
tablas del CRM que no se hicieron a mano en pg-1a, a partir de tools/pg/estructura-mysql.json (solo estructura).

Correr:  python3 tools/pg/generar.py && node tools/sql-pg.mjs
Las reglas (destinos, renombres, llaves y papeleras) están en tools/pg/reglas.py.
"""
import json, os, re, sys

sys.path.insert(0, os.path.dirname(__file__))
from reglas import AREAS, DEST, PREVIOS, PAPELERAS, COMPUESTAS, TITULOS, ref_de, renombre, CRUDAS, POLIMORFICAS, SIN_ID

PRE = '''-- sistema.tocar: durante la copia del CRM (SET LOCAL sistema.copiando = 'si') respeta la fecha que trae el MySQL.
CREATE OR REPLACE FUNCTION sistema.tocar() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF coalesce(current_setting('sistema.copiando', true), '') = 'si' THEN RETURN NEW; END IF;
  NEW.actualizado_en := now();
  RETURN NEW;
END $$;
'''
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
EST = json.load(open(os.path.join(RAIZ, 'tools/pg/estructura-mysql.json')))
TABLA = {**PREVIOS, **DEST}


def tipo_pg(ty):
    b = ty.split('(')[0]
    if ty == 'tinyint(1)': return 'boolean', 'b'
    if b in ('int', 'smallint', 'tinyint', 'mediumint'): return 'integer', 'i'
    if b == 'bigint': return 'bigint', 'i'
    if b == 'decimal': return 'numeric' + ty[len(b):], 'n'
    if b in ('double', 'float'): return 'double precision', 'n'
    if b == 'date': return 'date', 'f'
    if b in ('datetime', 'timestamp'): return 'timestamptz', 't'
    if b == 'time': return 'time', 'h'
    if b == 'json': return 'jsonb', 'j'
    return 'text', ''


def destino_ref(r):
    """'esquema.tabla#origen' → (tabla, sufijo de filtro)."""
    t = TABLA.get(r, r)
    return t + ('#' + r if t in COMPUESTAS else '')


def columnas(origen):
    """Columnas destino: [(nombre, tipo_pg, token_dsl, ref)] para la tabla base `origen`."""
    fks = dict(EST[origen]['fk'])
    nombres = [c for c, _ in EST[origen]['cols']]
    out = []
    for c, ty in EST[origen]['cols']:
        if c == 'id': continue
        tpg, letra = tipo_pg(ty)
        if c in POLIMORFICAS:
            for nuevo, tipocol, valor, destino in POLIMORFICAS[c]:
                out.append((nuevo, 'bigint', f'{nuevo}={c}?{tipocol}={valor}>{destino_ref(destino)}', TABLA[destino]))
            continue
        r = ref_de(origen, c, fks.get(c)) if letra == 'i' else None
        n = renombre(origen, c, r, nombres)
        if r:
            dr = destino_ref(r)
            out.append((n, 'bigint', (n if n == c else f'{n}={c}') + f'>{dr}', TABLA[r]))
        else:
            tok = (n if n == c else f'{n}={c}') + (f':{letra}' if letra else '')
            out.append((n, 'bigint' if c in CRUDAS else tpg, tok, None))
    return out


def tabla_sql(origen, cols, tiene_pap):
    dest = DEST[origen]
    nombres = [n for n, *_ in cols]
    extra = []
    if 'deleted_at' not in nombres: extra.append(('deleted_at', 'timestamptz'))
    if 'deleted_by' not in nombres: extra.append(('deleted_by', 'bigint'))
    if 'motivo_borrado' not in nombres: extra.append(('motivo_borrado', 'text'))
    if any(r for *_, r in cols): extra.append(('legacy_refs', 'jsonb'))
    if tiene_pap: extra.append(('papelera_datos', 'jsonb'))
    comp = dest in COMPUESTAS
    natural = SIN_ID.get(origen, {}).get('conflicto')
    extra += [('legacy_tabla', 'text')] if comp else []
    if not natural: extra.append(('legacy_id', 'bigint' + ('' if comp else ' UNIQUE')))
    filas = [('id', 'bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY')] + [(n, t) for n, t, *_ in cols] + extra
    w = max(len(n) for n, _ in filas)
    s = f'CREATE TABLE IF NOT EXISTS {dest} (\n' + ',\n'.join(f'  {n.ljust(w)} {t}' for n, t in filas)
    s += (',\n  UNIQUE (legacy_tabla, legacy_id)' if comp else '') + (f',\n  UNIQUE ({natural})' if natural else '') + '\n);\n'
    corto = dest.split('.')[1]
    for n, _, _, r in cols:
        if r: s += f'CREATE INDEX IF NOT EXISTS {corto}_{n}_idx ON {dest} ({n});\n'
    for c in CRUDAS:
        if c in [x for x, *_ in cols]:
            s += f"COMMENT ON COLUMN {dest}.{c} IS 'id del CRM sin traducir (referencia variable); se resuelve al migrar el módulo';\n"
    if 'actualizado_en' in nombres:
        s += f'DROP TRIGGER IF EXISTS {corto}_tocar ON {dest};\n'
        s += f'CREATE TRIGGER {corto}_tocar BEFORE UPDATE ON {dest} FOR EACH ROW EXECUTE FUNCTION sistema.tocar();\n'
    return s


def fk_sql(dest, col, ref):
    nombre = f"{dest.split('.')[1]}_{col}_fk"[:63]
    return (f"DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = '{nombre}') THEN\n"
            f"  ALTER TABLE {dest} ADD CONSTRAINT {nombre} FOREIGN KEY ({col}) REFERENCES {ref}(id) ON DELETE SET NULL;\n"
            f"END IF; END $$;\n")


def mapa_papelera(pap, cfg, base_cols):
    """Token DSL de una papelera fusionada en su tabla base."""
    pcols = [c for c, _ in EST[pap]['cols']]
    toks = []
    usadas = set()
    for n, _, tok, r in base_cols:
        orig = re.match(r'^\w+(?:=([\w.]+))?', tok).group(1) or n
        if '?' in tok:  # polimórfica: misma lógica si la papelera tiene la columna
            src = tok.split('=')[1].split('?')[0]
            if src in pcols: toks.append(tok); usadas |= {src, tok.split('?')[1].split('=')[0]}
            continue
        fuente = cfg.get('mapa', {}).get(n) or cfg.get('mapa', {}).get(orig)
        if fuente:
            limpia = fuente.replace('@p', '')
            toks.append(re.sub(r'^(\w+)(=[\w.]+)?', f'{n}={limpia}', tok) + ('@p' if '@p' in fuente else '')); usadas.add(limpia); continue
        if orig in pcols:
            toks.append(tok); usadas.add(orig); continue
        if cfg.get('json'):
            toks.append(re.sub(r'^(\w+)(=[\w.]+)?', f"{n}={cfg['json']}.{orig}", tok))
    for n, (src, letra) in cfg.get('borrado', {}).items():
        toks.append(f'{n}={src}' + (f':{letra}' if letra and not letra.startswith('>') else '') + (letra if letra and letra.startswith('>') else ''))
        usadas.add(src)
    usadas |= {cfg.get('legacy', 'id'), cfg.get('json') or ''}
    resto = [c for c in pcols if c not in usadas or c == 'id']
    toks.append('papelera_datos=*' + ','.join(resto))
    return ' '.join(toks)


def main():
    salida_ts = os.path.join(RAIZ, 'apps/api/src/modulos/migracion/mapas/gen')
    os.makedirs(salida_ts, exist_ok=True)
    creadas = set(PREVIOS.values())
    pendientes = []  # (dest, col, ref) sin crear aún
    papeleras_de = {v['base']: k for k, v in PAPELERAS.items()}
    for num, area, titulo, tablas in AREAS:
        sql = [f'-- {num} · {titulo}. Generado por tools/pg/generar.py desde la estructura del CRM: no editar a mano.\n']
        if num == AREAS[0][0]: sql.append(PRE)
        ts = []
        for o in tablas:
            cols = columnas(o)
            dest = DEST[o]
            sql.append(tabla_sql(o, cols, o in papeleras_de))
            creadas.add(dest)
            for n, _, _, r in cols:
                if r: pendientes.append((dest, n, r))
            comp = dest in COMPUESTAS
            spec = ' '.join(t for _, _, t, _ in cols)
            o1 = {'legacyTabla': o} if comp else dict(SIN_ID.get(o, {}))
            opc = ', { ' + ', '.join(f"{k}: '{v}'" for k, v in o1.items()) + ' }' if o1 else ''
            ts.append(f"  m('{o}', '{TITULOS.get(o, o)}', '{o}', '{dest}', '{spec}'{opc}),")
            if o in papeleras_de:
                p = papeleras_de[o]; cfg = PAPELERAS[p]
                o2 = {'legacy': cfg['legacy']} if cfg.get('legacy') else {}
                if comp: o2['legacyTabla'] = p
                opc2 = ', { ' + ', '.join(f"{k}: '{v}'" for k, v in o2.items()) + ' }' if o2 else ''
                ts.append(f"  m('{p}', '{TITULOS.get(p, p)}', '{p}', '{dest}', '{mapa_papelera(p, cfg, cols)}'{opc2}),")
        listas = [x for x in pendientes if x[2] in creadas]
        pendientes = [x for x in pendientes if x[2] not in creadas]
        if listas:
            sql.append('-- Llaves foráneas (también las de tablas anteriores que apuntan a las de este archivo)\n')
            sql += [fk_sql(*x) for x in listas]
        open(os.path.join(RAIZ, f'sql/pg/{num}-{area}.sql'), 'w').write('\n'.join(sql))
        nombre = area.upper().replace('-', '_')
        open(os.path.join(salida_ts, f'{area}.ts'), 'w').write(
            "/* Generado por tools/pg/generar.py: no editar a mano (cambiar tools/pg/reglas.py y volver a generar). */\n"
            "import { m } from '../../dsl';\nimport type { Mapa } from '../../tipos';\n\n"
            f"export const {nombre}: Mapa[] = [\n" + '\n'.join(ts) + '\n];\n')
        print(f'✓ {num}-{area}: {len(tablas)} tablas')
    if pendientes: print('Sin destino:', pendientes)


if __name__ == '__main__':
    main()
