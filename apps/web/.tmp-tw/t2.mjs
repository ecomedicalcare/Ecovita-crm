import { compile } from 'tailwindcss';
import { readFileSync } from 'fs';
import { createRequire } from 'module';
const req = createRequire('/home/user/ecovita-crm/apps/web/package.json');
const css = `@import 'tailwindcss/theme.css'; @theme inline { --text-gx: .74rem; --color-gb: color-mix(in srgb, var(--ck-acc) calc(12% + var(--i) * 88%), var(--ck-card)); } @import 'tailwindcss/utilities.css';`;
const c = await compile(css, { base: '/', loadStylesheet: async (id, base) => ({ content: readFileSync(req.resolve(id), 'utf8'), base }) });
const o=c.build(process.argv.slice(2)); console.log(o.slice(o.length-1500));
