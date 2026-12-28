import { compile } from 'tailwindcss';
import { readFileSync } from 'fs';
const css = `@import 'tailwindcss/theme.css'; @import 'tailwindcss/utilities.css';`;
const c = await compile(css, { loadStylesheet: async (id, base) => { const p = (await import('module')).createRequire('/home/user/ecovita-crm/apps/web/package.json').resolve(id.endsWith('.css')? id : id+'/index.css'); return { content: readFileSync(p,'utf8'), base }; } });
console.log(c.build(process.argv.slice(2)));
