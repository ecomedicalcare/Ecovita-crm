import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { OpcionesItems } from '@ecovita/shared';
import { Icono, confirmar, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_OPC, enviar, item, opciones } from '../api';
import { err } from '../util';
import { desdeItem, nuevoForm, type FormItem, type PonerForm } from './estado';
import { SeccionesItem } from './Secciones';
import { VistaItem } from './Vista';
import '../items.css';

/**
 * Formulario de un ítem (item.php?modo=form del CRM): nuevo o editar, con vista previa en vivo, aviso de cambios sin
 * guardar, Ctrl + S y «Guardar y crear otro». Las reglas son las de guardar_item (también se revisan en la API).
 */
export default function PaginaFormItem() {
  const { id: idTxt } = useParams(), id = Number(idTxt) || 0, nav = useNavigate();
  const { datos: op } = useConsulta(CLAVE_OPC, opciones, { mantener: true });
  const [f, setF] = useState<FormItem | null>(null), [sucio, setSucio] = useState(false), [ocupado, setOcupado] = useState(false), [errores, setErrores] = useState<Record<string, string>>({});
  const [numero, setNumero] = useState(0);
  useEffect(() => {
    if (!op || f) return;
    if (!id) { setF(nuevoForm(op)); setNumero(op.siguiente); return; }
    item(id).then((it) => { setF(desdeItem(it)); setNumero(it.numero); }).catch((e) => { toast('error', err(e, 'No se pudo abrir el ítem.')); nav('/item'); });
  }, [op, id, f, nav]);
  useEffect(() => {
    if (!sucio) return;
    const av = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', av); return () => window.removeEventListener('beforeunload', av);
  }, [sucio]);
  const poner: PonerForm = (c) => { setF((x) => (x ? { ...x, ...c } : x)); setSucio(true); setErrores((e) => { const n = { ...e }; for (const k of Object.keys(c)) delete n[k]; return n; }); };
  const validar = (x: FormItem) => {
    const e: Record<string, string> = {};
    if (x.nombre.trim().length < 2) e.nombre = 'El nombre debe tener al menos 2 caracteres.';
    if (!x.categoria_id) e.categoria_id = 'La categoría es obligatoria.';
    if (!x.unidad_id) e.unidad_id = 'El Item Unidad es obligatorio.';
    if ((Number(x.precio) || 0) < 0) e.precio = 'El precio no puede ser negativo.';
    return e;
  };
  const guardar = async (otro: boolean) => {
    if (!f || !op || ocupado) return;
    const e = validar(f);
    setErrores(e);
    if (Object.keys(e).length) { toast('warn', Object.values(e)[0]!); document.getElementById(Object.keys(e)[0] === 'nombre' ? 'itNombre' : Object.keys(e)[0] === 'categoria_id' ? 'itCat' : 'itUni')?.focus(); return; }
    setOcupado(true);
    try {
      const r = await enviar<{ id: number; msg: string }>('guardar', { ...f, imagen: undefined });
      toast('ok', r.msg); setSucio(false);
      if (otro) { setF({ ...nuevoForm(op), tipo_item: f.tipo_item, categoria_id: f.categoria_id, unidad_id: f.unidad_id }); setNumero((n) => n + 1); window.scrollTo({ top: 0 }); }
      else nav(`/item?id=${r.id}`);
    } catch (x) { toast('error', err(x, 'No se pudo guardar.')); } finally { setOcupado(false); }
  };
  useEffect(() => {
    const t = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); void guardar(false); } };
    window.addEventListener('keydown', t); return () => window.removeEventListener('keydown', t);
  });
  const cancelar = async () => {
    if (sucio && !(await confirmar({ title: '¿Salir sin guardar?', text: 'Los cambios se perderán.', icon: 'warning', confirmButtonText: 'Salir' })).isConfirmed) return;
    setSucio(false); nav(id ? `/item?id=${id}` : '/item');
  };
  const enviarForm = (e: FormEvent) => { e.preventDefault(); void guardar(false); };
  return (
    <div className="ck-page ck-apilado it-page">
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n={id ? 'pencil' : 'plus'} /></span> {id ? 'Editar ítem' : 'Nuevo ítem'}</h1>
          <p className="ck-sub">{id ? f?.nombre || 'Cargando…' : 'Registrar un servicio médico o un producto de inventario'}</p></div>
        <div className="ck-actions"><Link to="/item" className="ck-btn ck-btn--ghost" onClick={(e) => { if (sucio) { e.preventDefault(); void cancelar(); } }}><Icono n="arrow-left" /> Volver al catálogo</Link></div>
      </header>
      {!f || !op ? <div className="ck-card"><div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div></div> : (
        <form className="it-form" onSubmit={enviarForm} noValidate>
          <SeccionesItem f={f} op={op as OpcionesItems} poner={poner} errores={errores} />
          <VistaItem f={f} op={op} numero={numero} sucio={sucio} ocupado={ocupado} cancelar={() => void cancelar()} otro={() => void guardar(true)} />
        </form>)}
    </div>
  );
}
