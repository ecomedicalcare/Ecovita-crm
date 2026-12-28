import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { documentoFiscal, TIPOS_CONTRIBUYENTE, type EmpresaSesion } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { Alternar, Icono } from '@/kit';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Seleccion } from '@/components/ecognia/Campos';
import { VOLVER } from './clases';
import { BotonAcceso, Campo, useAviso, useBoton } from './piezas';
import { TarjetaAcceso } from './TarjetaAcceso';
import { LOGO_ACCESO } from '@/marco/hojaPublica';
import { telonCerrar } from '@/lib/telon';
import { adelantarEntrada } from '@/marco/precarga';
import { crearEmpresa, estadoEmpresa, marcarEmpresa, padronEmpresa } from './empresaSesion';

/**
 * Seleccionar empresa (pedido de Carlos, 25-nov-2026; como Kontab): todo usuario la ve al entrar (7-dic-2026). Con la
 * empresa ya creada (los datos de Mi empresa, que vienen del CRM) se elige con un toque; sin empresa, «Cree su primera
 * empresa»: RNC o cédula (el padrón de la DGII llena la razón social), razón social, nombre comercial, dirección, teléfono,
 * correo y régimen fiscal. «Crear nueva empresa» solo para el superadministrador; varias empresas llegan con el
 * multiempresa (docs/plan-escritorio-offline.md §6).
 */
/** Solo la primera letra del nombre (Carlos, 8-dic-2026): el selector no carga el logo de la empresa. */
const ini = (n: string) => n.trim().charAt(0).toUpperCase() || 'E';
/** Tarjeta de la empresa y del aviso «sin empresa». */
const TARJETA = 'flex w-full min-w-0 items-center gap-3.5 rounded-2xl border border-border bg-muted p-4 text-foreground';
const NUEVA = 'mt-2.5 h-11 w-full rounded-lg border-dashed border-primary font-bold text-primary dark:text-primary-claro';
const VACIO = { rnc: '', razon_social: '', nombre_comercial: '', direccion: '', telefono: '', correo: '', regimen: 'juridica' };

export function PaginaEmpresa() {
  const { usuario, salir } = useAuth(), ir = useNavigate(), loc = useLocation();
  const desde = ((loc.state as { desde?: string } | null)?.desde ?? '/').replace(/^\/empresa.*/, '/');
  const [emp, setEmp] = useState<EmpresaSesion | null | undefined>(undefined), [crear, setCrear] = useState(false), [puedeCrear, setPuedeCrear] = useState(false);
  const [f, setF] = useState(VACIO), [tipo, setTipo] = useState<'rnc' | 'cedula'>('rnc'), [malo, setMalo] = useState('');
  const { aviso, avisar } = useAviso(), btn = useBoton('Crear empresa y entrar');
  useEffect(() => void estadoEmpresa().then((r) => { setEmp(r.empresa); setPuedeCrear(r.puedeCrear); }).catch((e: Error) => { setEmp(null); avisar('err', e.message); }), [avisar]);
  const dig = f.rnc.replace(/\D/g, ''), largo = tipo === 'rnc' ? 9 : 11;
  useEffect(() => {
    if (dig.length !== largo) return;
    void padronEmpresa(dig).then(({ encontrado: x }) => x && setF((v) => ({ ...v, razon_social: v.razon_social || x.nombre, nombre_comercial: v.nombre_comercial || x.nombre_comercial }))).catch(() => undefined);
  }, [dig, largo]);
  if (!usuario?.pasos.elegirEmpresa) return <Navigate to="/" replace />;
  // Como al iniciar sesión: el telón se cierra sobre el logo de Ecognia y el sistema lo abre en su menú (lib/telon.ts)
  const entrar = () => { marcarEmpresa(); adelantarEntrada(desde); void telonCerrar(LOGO_ACCESO, true).then(() => ir(desde, { replace: true })); };
  const poner = (k: keyof typeof VACIO, v: string) => { setF((x) => ({ ...x, [k]: v })); setMalo(''); };
  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    const d = documentoFiscal(dig);
    const falla: [string, string] | null = dig.length !== largo ? ['rnc', `${tipo === 'rnc' ? 'El RNC lleva 9' : 'La cédula lleva 11'} dígitos.`] : !d.ok ? ['rnc', `${d.motivo}: revisa el número.`]
      : f.razon_social.trim().length < 3 ? ['razon_social', 'Escribe la razón social.'] : null;
    if (falla) { setMalo(falla[0]); avisar('err', falla[1]); return; }
    btn.poner('is-loading', 'Creando…');
    try { const r = await crearEmpresa({ ...f, rnc: dig, tipo }); btn.poner('is-ok', 'Listo'); avisar('ok', r.mensaje); window.setTimeout(entrar, 900); }
    catch (er) { btn.poner(null); avisar('err', (er as Error).message); }
  };
  const nombre = usuario.nombreCompleto.split(' ')[0] || usuario.username;
  return (
    <TarjetaAcceso titulo={crear ? 'Crear empresa' : 'Seleccionar empresa'} icono="building-2" aviso={aviso} volver={false}
      sub={crear ? 'Configure los datos de su empresa para comenzar.' : `Hola, ${nombre}. Elija la empresa con la que va a trabajar.`}>
      {emp === undefined ? <div className="p-5 text-center text-muted-foreground" aria-busy="true">Cargando…</div>
        : emp && !crear ? (
          <button type="button" data-empresa className={cn(TARJETA, 'cursor-pointer text-left transition hover:border-primary hover:shadow-card-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring animable:active:scale-98')} onClick={entrar}>
            <span data-inicial className="grid size-13 flex-none place-items-center rounded-lg bg-primary bg-degradado text-lg font-bold text-primary-foreground" aria-hidden="true">{ini(emp.nombre_comercial || emp.nombre)}</span>
            <span className="grid min-w-0 flex-auto gap-0.5 [&_small]:text-xs [&_small]:leading-snug [&_small]:break-words [&_small]:text-muted-foreground"><b className="text-base break-words">{emp.nombre_comercial || emp.nombre}</b><small>{[emp.nombre_comercial && emp.nombre_comercial !== emp.nombre ? emp.nombre : '', emp.rnc ? `RNC ${documentoFiscal(emp.rnc).formato || emp.rnc}` : ''].filter(Boolean).join(' · ')}</small>
              {emp.direccion && <small>{emp.direccion}</small>}</span>
            <Icono n="arrow-right" className="size-5 flex-none text-primary dark:text-primary-claro" />
          </button>
        ) : null}
      {emp && !crear && puedeCrear && (
        <Button type="button" variant="outline" className={NUEVA} onClick={() => avisar('warn', 'Varias empresas, cada una con sus datos aparte, llegan con el modo multiempresa. Hoy los datos de esta se cambian en Configuraciones › Mi empresa.')}>
          <Icono n="plus" /> Crear nueva empresa
        </Button>
      )}
      {emp === undefined || (emp && !crear) ? null : !crear ? (
          <div className={cn(TARJETA, 'flex-col gap-1.5 px-4 py-5.5 text-center')}>
            <span className="mb-1 grid size-13 place-items-center rounded-full bg-acc-100 text-primary dark:text-primary-claro"><Icono n="building-2" className="size-6" /></span><b className="text-base">{puedeCrear ? 'Cree su primera empresa' : 'Todavía no hay empresa'}</b><small className="text-sm text-muted-foreground">{puedeCrear ? 'Configure su empresa para empezar a usar el sistema.' : 'Pídale al administrador que la cree.'}</small>
            {puedeCrear && <Button type="button" variant="outline" className={NUEVA} onClick={() => setCrear(true)}><Icono n="plus" /> Crear nueva empresa</Button>}
          </div>
        ) : (
          <form noValidate onSubmit={(e) => void enviar(e)} className="grid gap-3">
            <Alternar etiqueta="Tipo de documento" className="self-center" valor={tipo} opciones={[{ valor: 'rnc', etiqueta: 'RNC' }, { valor: 'cedula', etiqueta: 'Cédula' }]}
              onCambiar={(t) => { setTipo(t as 'rnc' | 'cedula'); poner('rnc', ''); }} />
            <Campo id="empRnc" icono="hash" etiqueta={tipo === 'rnc' ? 'RNC (9 dígitos) *' : 'Cédula (11 dígitos) *'} inputMode="numeric" maxLength={13} autoFocus value={f.rnc} error={malo === 'rnc'}
              onChange={(e) => poner('rnc', e.target.value.replace(/[^\d-]/g, ''))} />
            <Campo id="empRazon" icono="landmark" etiqueta="Razón social *" maxLength={200} value={f.razon_social} error={malo === 'razon_social'} onChange={(e) => poner('razon_social', e.target.value)} />
            <Campo id="empCom" icono="briefcase" etiqueta="Nombre comercial" maxLength={200} value={f.nombre_comercial} onChange={(e) => poner('nombre_comercial', e.target.value)} />
            <Campo id="empDir" icono="map-pin" etiqueta="Dirección" maxLength={300} value={f.direccion} onChange={(e) => poner('direccion', e.target.value)} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Campo id="empTel" icono="phone" etiqueta="Teléfono" type="tel" maxLength={30} value={f.telefono} onChange={(e) => poner('telefono', e.target.value)} />
              <Campo id="empCorreo" icono="mail" etiqueta="Correo" type="email" maxLength={190} value={f.correo} onChange={(e) => poner('correo', e.target.value)} />
            </div>
            <Seleccion etiqueta="Régimen fiscal" valor={f.regimen} onCambiar={(v) => poner('regimen', v)} opciones={TIPOS_CONTRIBUYENTE.map(([k, t]) => ({ valor: k, etiqueta: t }))} />
            <BotonAcceso estado={btn.estado} icono="arrow-right" />
            {emp === null && <Button type="button" variant="ghost" className="justify-self-center text-muted-foreground" onClick={() => setCrear(false)}><Icono n="arrow-left" /> Volver</Button>}
          </form>
        )}
      <a className={VOLVER} href="/login" data-no-progreso onClick={(e) => { e.preventDefault(); void salir(); }}><Icono n="log-out" /> Cerrar sesión</a>
    </TarjetaAcceso>
  );
}
