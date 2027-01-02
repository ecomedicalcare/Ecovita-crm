import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useNavegacion } from '@/marco/navegacion';
import { VISTAS_CONTACTOS, type Contacto, type VistaContactos } from '@ecovita/shared';
import { AccionesCabecera, BarraLista, Boton, Buscador, CabeceraPagina, Cargando, Cifras, confirmar, Lista, nf, Pagina, Paginacion, PestanasGoo, toast, Vacio } from '@/kit';
import { avisarPapelera } from '../papelera/deshacer';
import { usePapeleraDe } from '../papelera/enlace';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { FormContacto } from './FormContacto';
import { ListaContactos } from './Lista';

/**
 * Maestros › Contactos (fin-3, docs/plan-finanzas.md): clientes y proveedores en un solo maestro. Pestañas Todos / Clientes /
 * Proveedores / Inactivos con su número, buscador (nombre, RNC, teléfono, correo), ficha y «Traer empresas como clientes»
 * (Salud ocupacional), sin duplicar. URL: ?vista ?q ?p ?id ?nuevo.
 */
const EDITAR = ['puede_crear_facturas', 'puede_editar_inventario', 'puede_crear_contabilidad'] as const;

export default function PaginaContactos() {
  const { puede } = useAuth(), editable = EDITAR.some((x) => puede(x));
  const [sp, setSp] = useSearchParams(), vista = (VISTAS_CONTACTOS.some(([k]) => k === sp.get('vista')) ? sp.get('vista') : 'todos') as VistaContactos;
  const enApps = useNavegacion() === 'apps'; // map-4: la acción principal ya está en el menú propio de arriba
  const page = Number(sp.get('p')) || 1, [q, setQ] = useState(sp.get('q') ?? '');
  const [form, setForm] = useState<Partial<Contacto> | null>(sp.has('nuevo') ? {} : null);
  const k = api.claveLista(vista, sp.get('q') ?? '', page), { datos: d, error, recargar } = useConsulta(k, () => api.lista(k), { mantener: true });
  // NAV-011 (30-dic-2026): pestaña y página quedan en el historial (Atrás vuelve a la vista anterior); lo que se escribe, no
  const urlSet = (c: Record<string, string | number | null>, empujar = false) => { const n = new URLSearchParams(sp); for (const [a, v] of Object.entries(c)) { if (!v || (a === 'vista' && v === 'todos')) n.delete(a); else n.set(a, String(v)); } setSp(n, { replace: !empujar }); };
  useEffect(() => { const t = window.setTimeout(() => { if (q !== (sp.get('q') ?? '')) urlSet({ q, p: null }); }, 300); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const id = Number(sp.get('id')); if (id && d) { const c = d.items.find((x) => x.id === id); if (c) setForm(c); } }, [d]); // eslint-disable-line react-hooks/exhaustive-deps
  // ?nuevo=1 también estando ya en Contactos (hoja «Crear», app-3)
  useEffect(() => { if (sp.has('nuevo')) setForm((f) => f ?? {}); }, [sp.get('nuevo')]); // eslint-disable-line react-hooks/exhaustive-deps
  const papelera = usePapeleraDe('contactos');
  const cerrar = () => { setForm(null); urlSet({ id: null, nuevo: null }); };
  const accion = async (c: Contacto, a: 'activar' | 'desactivar' | 'eliminar') => {
    if (a === 'eliminar' && !(await confirmar({ title: `¿Eliminar «${c.nombre}»?`, text: 'Se puede restaurar desde la Papelera.', icon: 'warning', confirmButtonText: 'Enviar a la papelera' })).isConfirmed) return;
    try {
      const { mensaje } = await api.accion(c.id, a);
      avisarPapelera(mensaje, 'contacto', a === 'eliminar' ? [c.id] : []); recargar();
    } catch (e) { toast('error', (e as Error).message); }
  };
  const importar = async () => {
    if (!(await confirmar({ title: `¿Traer ${d?.empresasSinVincular ?? 0} empresa(s) como clientes?`, text: 'Las que ya existan con el mismo RNC o nombre solo se enlazan, no se duplican.', icon: 'question', confirmButtonText: 'Traer empresas' })).isConfirmed) return;
    try { toast('ok', (await api.importarEmpresas()).mensaje); recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  const v = d?.vistas;
  const pag = d && d.total > 0 ? <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={(d.page - 1) * 25 + 1} hasta={(d.page - 1) * 25 + d.items.length} onIr={(p) => urlSet({ p }, true)} /> : undefined;
  return (
    <Pagina>
      <CabeceraPagina icono="contact" titulo="Contactos" sub="Clientes y proveedores en un solo lugar: los usan Ventas, Compras, Inventario y Tesorería."
        acciones={<AccionesCabecera mas={[papelera]} celular={[editable && !!d?.empresasSinVincular && { ico: 'building-2', txt: `Traer ${nf(d.empresasSinVincular)} empresa${d.empresasSinVincular === 1 ? '' : 's'}`, fn: () => void importar() }]}>
          {editable && !!d?.empresasSinVincular && <Boton icono="building-2" onClick={() => void importar()}>Traer {nf(d.empresasSinVincular)} empresa{d.empresasSinVincular === 1 ? '' : 's'}</Boton>}
          {editable && !enApps && <Boton variante="primary" icono="plus" onClick={() => { setForm({}); urlSet({ nuevo: 1 }); }}>Nuevo contacto</Boton>}
        </AccionesCabecera>} />
      <PestanasGoo etiqueta="Vistas de contactos" activa={vista} onCambiar={(x) => urlSet({ vista: x, p: null }, true)}
        pestanas={VISTAS_CONTACTOS.map(([k2, t, ic]) => ({ valor: k2, etiqueta: t, icono: ic, contador: v?.[k2] }))} />
      <Cifras cifras={([['contact', 'Activos', v?.todos], ['user-check', 'Clientes', v?.clientes], ['truck', 'Proveedores', v?.proveedores], ['archive', 'Inactivos', v?.inactivos]] as const)
        .map(([icono, etiqueta, n]) => ({ icono, etiqueta, valor: n === undefined ? '—' : nf(n) }))} />
      <Lista etiqueta="Contactos">
        <BarraLista etiqueta="Buscar contactos">
          <Buscador id="ctBuscar" valor={q} onCambiar={setQ} placeholder="Buscar por nombre, RNC, cédula, teléfono o correo" etiqueta="Buscar contactos" tecla="/" />
        </BarraLista>
        {error && !d ? <Vacio error icono="circle-x" titulo="No se pudo cargar" detalle={String(error)} extra={<Boton tamano="sm" variante="soft" icono="refresh-cw" onClick={() => void recargar()}>Reintentar</Boton>} />
          : !d ? <Cargando clase="p-4" />
            : !d.items.length ? <Vacio icono="contact" titulo={sp.get('q') ? 'Nada coincide con la búsqueda' : 'Todavía no hay contactos aquí'}
              detalle={sp.get('q') ? 'Prueba con otra palabra o con el RNC sin guiones.' : 'Agrega un cliente o un proveedor, o trae las empresas de Salud ocupacional.'} />
              : <ListaContactos items={d.items} editable={editable} paginacion={pag} abrir={(c) => { setForm(c); urlSet({ id: c.id }); }} accion={(c, a) => void accion(c, a)} />}
      </Lista>
      <FormContacto inicial={form} cfg={d?.cfg} editable={editable} onCerrar={cerrar} onGuardado={() => { cerrar(); recargar(); }} />
    </Pagina>
  );
}
