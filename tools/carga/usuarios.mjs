// Prueba de carga con usuarios virtuales de Ecognia (docs/plan-capacidad.md). SOLO contra el entorno local con datos
// ficticios (tools/auditoria/levantar.sh); nunca contra producción.
// uso: B=http://localhost:4000 node tools/carga/usuarios.mjs <usuarios> <segundos> <pausa_s> [logins_en_rafaga]
const B=process.env.B||'http://localhost:4000';
if(!/^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(B)){console.error('Solo contra localhost');process.exit(1)}
const [N=1000,DUR=60,PAUSA=15,LOGINS=0]=process.argv.slice(2).map(Number);
const login=async()=>{const r=await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json',origin:'http://localhost:5173'},body:JSON.stringify({usuario:process.env.E2E_USUARIO||'e2e',password:process.env.E2E_CLAVE||'Clave-E2E-ficticia-1'})});const j=await r.json();return j.accessToken||j.data?.accessToken;};
const tok=await login(); if(!tok){console.error('sin token');process.exit(1)}
const hoy=new Date(Date.now()-4*3600e3).toISOString().slice(0,10);
// ANTES=1: las peticiones de antes de cap-2 (la Agenda pedía 8 rutas; ahora la pantalla y el aviso de tareas)
const AGENDA_ANTES=['/api/agenda/opciones',`/api/agenda/eventos?vista=day&fecha=${hoy}`,'/api/agenda/kpis','/api/agenda/por_revisar','/api/agenda/papelera_hoy',`/api/inventario/faltantes?fecha=${hoy}`,'/api/tareas/aviso',`/api/tareas/listar?desde=${hoy}&hasta=${hoy}&vista=cargo`];
const AGENDA=[`/api/agenda/pantalla?vista=day&fecha=${hoy}&insumos=${hoy}&tareas=1`,'/api/tareas/aviso'];
const P={agenda:process.env.ANTES==='1'?AGENDA_ANTES:AGENDA,
 pacientes:['/api/pacientes?','/api/pacientes/stats?periodo=12s','/api/pacientes/opciones','/api/pacientes/pulso'],
 inicio:['/api/marco','/api/preferencias','/api/eco/identidad','/api/dashboard/datos?rango=mes'],
 buscar:['/api/pacientes/buscar?q=mar']};
const mezcla=['agenda','agenda','pacientes','pacientes','inicio','buscar'];
const lat={};let err=0,tot=0,lent5=0;const fin=Date.now()+DUR*1000;const t0=Date.now();
const dormir=ms=>new Promise(r=>setTimeout(r,ms));
const pant=async k=>{const t=performance.now();try{const rs=await Promise.all(P[k].map(u=>fetch(B+u,{headers:{authorization:'Bearer '+tok},signal:AbortSignal.timeout(30000)}).then(async r=>{await r.arrayBuffer();return r.status})));if(rs.some(s=>s!==200))err++;}catch{err++}const d=performance.now()-t;(lat[k]??=[]).push(d);tot++;if(d>5000)lent5++;};
const vu=async()=>{await dormir(Math.random()*PAUSA*1000);while(Date.now()<fin){await pant(mezcla[Math.floor(Math.random()*mezcla.length)]);await dormir(PAUSA*1000*(0.5+Math.random()));}};
const lg=[];const rafaga=async()=>{await Promise.all(Array.from({length:LOGINS},async()=>{await dormir(Math.random()*60000);const t=performance.now();try{await login()}catch{err++}lg.push(performance.now()-t)}))};
await Promise.all([...Array.from({length:N},vu),rafaga()]);
const q=(a,p)=>a.length?a.sort((x,y)=>x-y)[Math.floor(a.length*p)].toFixed(0):'-';
const out={usuarios:N,segundos:DUR,pausa_s:PAUSA,logins:LOGINS,pantallas:tot,pant_s:(tot/((Date.now()-t0)/1000)).toFixed(1),errores:err,mas_de_5s:lent5};
const todas=Object.values(lat).flat();out.todas={p50:q(todas,.5),p95:q(todas,.95)};
for(const k in lat)out[k]={n:lat[k].length,p50:q(lat[k],.5),p95:q(lat[k],.95)};
if(lg.length)out.login={p50:q(lg,.5),p95:q(lg,.95)};
console.log(JSON.stringify(out));
