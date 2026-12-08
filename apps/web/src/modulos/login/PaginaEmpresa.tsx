import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { documentoFiscal, TIPOS_CONTRIBUYENTE, type EmpresaSesion } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { Icono } from '@/kit';
import { BotonAcceso, Campo, useAviso, useBoton } from './piezas';
import { TarjetaAcceso } from './TarjetaAcceso';
import { LOGO_ACCESO } from './useHojaAcceso';
import { telonCerrar } from '@/lib/telon';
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
  const entrar = () => { marcarEmpresa(); void telonCerrar(LOGO_ACCESO, true).then(() => ir(desde, { replace: true })); };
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
    <TarjetaAcceso titulo={crear ? 'Crear empresa' : 'Seleccionar empresa'} icono="building-2" aviso={aviso} volver={false} soloMarca
      sub={crear ? 'Configure los datos de su empresa para comenzar.' : `Hola, ${nombre}. Elija la empresa con la que va a trabajar.`}>
      {emp === undefined ? <div className="au-emp__cargando" aria-busy="true">Cargando…</div>
        : emp && !crear ? (
          <button type="button" className="au-emp" onClick={entrar}>
            <span className="au-emp__logo" aria-hidden="true">{ini(emp.nombre_comercial || emp.nombre)}</span>
            <span className="au-emp__t"><b>{emp.nombre_comercial || emp.nombre}</b><small>{[emp.nombre_comercial && emp.nombre_comercial !== emp.nombre ? emp.nombre : '', emp.rnc ? `RNC ${documentoFiscal(emp.rnc).formato || emp.rnc}` : ''].filter(Boolean).join(' · ')}</small>
              {emp.direccion && <small>{emp.direccion}</small>}</span>
            <Icono n="arrow-right" />
          </button>
        ) : null}
      {emp && !crear && puedeCrear && (
        <button type="button" className="au-emp__nueva" onClick={() => avisar('warn', 'Varias empresas, cada una con sus datos aparte, llegan con el modo multiempresa. Hoy los datos de esta se cambian en Configuraciones › Mi empresa.')}>
          <Icono n="plus" /> Crear nueva empresa
        </button>
      )}
      {emp === undefined || (emp && !crear) ? null : !crear ? (
          <div className="au-emp__vacia">
            <span className="au-emp__vacia-ico"><Icono n="building-2" /></span><b>{puedeCrear ? 'Cree su primera empresa' : 'Todavía no hay empresa'}</b><small>{puedeCrear ? 'Configure su empresa para empezar a usar el sistema.' : 'Pídale al administrador que la cree.'}</small>
            {puedeCrear && <button type="button" className="au-emp__nueva" onClick={() => setCrear(true)}><Icono n="plus" /> Crear nueva empresa</button>}
          </div>
        ) : (
          <form noValidate onSubmit={(e) => void enviar(e)} className="au-emp__form">
            <div className="au-seg" role="tablist" aria-label="Tipo de documento" data-i={tipo === 'rnc' ? 0 : 1}>
              {(['rnc', 'cedula'] as const).map((t) => <button key={t} type="button" role="tab" aria-selected={tipo === t} onClick={() => { setTipo(t); poner('rnc', ''); }}>{t === 'rnc' ? 'RNC' : 'Cédula'}</button>)}
              <i className="au-seg__pill" aria-hidden="true" />
            </div>
            <Campo id="empRnc" icono="hash" etiqueta={tipo === 'rnc' ? 'RNC (9 dígitos) *' : 'Cédula (11 dígitos) *'} inputMode="numeric" maxLength={13} autoFocus value={f.rnc} error={malo === 'rnc'}
              onChange={(e) => poner('rnc', e.target.value.replace(/[^\d-]/g, ''))} />
            <Campo id="empRazon" icono="landmark" etiqueta="Razón social *" maxLength={200} value={f.razon_social} error={malo === 'razon_social'} onChange={(e) => poner('razon_social', e.target.value)} />
            <Campo id="empCom" icono="briefcase" etiqueta="Nombre comercial" maxLength={200} value={f.nombre_comercial} onChange={(e) => poner('nombre_comercial', e.target.value)} />
            <Campo id="empDir" icono="map-pin" etiqueta="Dirección" maxLength={300} value={f.direccion} onChange={(e) => poner('direccion', e.target.value)} />
            <div className="au-emp__dos">
              <Campo id="empTel" icono="phone" etiqueta="Teléfono" type="tel" maxLength={30} value={f.telefono} onChange={(e) => poner('telefono', e.target.value)} />
              <Campo id="empCorreo" icono="mail" etiqueta="Correo" type="email" maxLength={190} value={f.correo} onChange={(e) => poner('correo', e.target.value)} />
            </div>
            <label className="au-emp__sel"><span>Régimen fiscal</span>
              <select value={f.regimen} onChange={(e) => poner('regimen', e.target.value)}>{TIPOS_CONTRIBUYENTE.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
            <BotonAcceso estado={btn.estado} icono="arrow-right" conSpan={false} />
            {emp === null && <button type="button" className="au-emp__volver" onClick={() => setCrear(false)}><Icono n="arrow-left" /> Volver</button>}
          </form>
        )}
      <a className="au-volver" href="/login" data-no-progreso onClick={(e) => { e.preventDefault(); void salir(); }}><Icono n="log-out" /> Cerrar sesión</a>
    </TarjetaAcceso>
  );
}
