import { Suspense, lazy, useEffect, useState } from 'react';
import type { Bloque, CorreoFicha, CorreoPlantilla, DefCorreo, EnLinea, MarcaCorreo } from '@ecovita/shared';
import { Boton, Interruptor, confirmar, toast } from '@/kit';
import { fechaHora } from '@/kit/formato';
import * as api from './api';
import { marcarCambios } from './estado';
import { VistaCorreo } from './VistaCorreo';

/**
 * Ficha de un correo (doc-5a): asunto, mensaje, WhatsApp y SMS con Datos; el botón para abrir el documento y el PDF
 * adjunto; «Restaurar» al texto de hoy, «Enviarme una prueba», Guardar borrador y Publicar. Lo publicado es lo que
 * manda el módulo; sin publicado sigue saliendo el texto de hoy.
 */
const EditorTexto = lazy(() => import('@/kit/documento/EditorDocumento').then((m) => ({ default: m.EditorTexto })));
const ESPERA = (
  <div className="h-12 rounded-md bg-foreground/7 animable:animate-pulse" aria-busy="true" />
);

/** El asunto va en una sola línea: los párrafos se juntan. */
const unaLinea = (bs: Bloque[]): Bloque[] => [
  {
    tipo: 'parrafo',
    contenido: bs.flatMap((b, i): EnLinea[] =>
      b.tipo === 'parrafo' || b.tipo === 'titulo'
        ? [...(i ? [{ t: 'texto', v: ' ' } as EnLinea] : []), ...b.contenido.filter((x) => x.t !== 'linea')]
        : [],
    ),
  },
];

/** Ayuda del WhatsApp por sección (doc-5b: Meta; doc-5c, C5: el enlace lo agrega el envío). */
const AYUDA_WA: Partial<Record<string, string>> = {
  agenda: 'Mensaje corto. Si su proveedor usa una plantilla aprobada por Meta, sale esa.',
  pacs: 'Mensaje corto. El enlace de cada estudio se agrega solo al final.',
  evaluaciones: 'Mensaje corto. El enlace para verificarla se agrega solo al final.',
};

function Campo({ titulo, ayuda, children }: { titulo: string; ayuda?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold">{titulo}</span>
        {ayuda && <span className="text-sm text-muted-foreground">{ayuda}</span>}
      </div>
      <Suspense fallback={ESPERA}>{children}</Suspense>
    </div>
  );
}

export function FichaCorreo({ def, ficha, marca }: { def: DefCorreo; ficha: CorreoFicha; marca: MarcaCorreo }) {
  const base = ficha.borrador ?? ficha.publicada;
  const [c, setC] = useState<CorreoPlantilla>(() => base?.contenido ?? ficha.hoy);
  const [cambios, setCambios] = useState(false);
  useEffect(() => {
    marcarCambios(cambios);
    return () => marcarCambios(false);
  }, [cambios]);
  const [ver, setVer] = useState(0); // reinicia los editores al restaurar o descartar
  const [ocupado, setOcupado] = useState<'' | 'guardar' | 'publicar' | 'prueba' | 'descartar'>('');
  const poner = (p: Partial<CorreoPlantilla>) => {
    setC((x) => ({ ...x, ...p }));
    setCambios(true);
  };
  const hacer = async (que: typeof ocupado, fn: () => Promise<void>) => {
    setOcupado(que);
    try {
      await fn();
    } catch (e) {
      toast('error', (e as Error).message || 'No se pudo completar.');
    } finally {
      setOcupado('');
    }
  };
  const guardar = () =>
    hacer('guardar', async () => {
      toast('ok', (await api.guardar(def.clave, c)).msg);
      setCambios(false);
    });
  const publicar = () =>
    hacer('publicar', async () => {
      if (
        !(
          await confirmar({
            title: `¿Publicar el correo «${def.etiqueta}»?`,
            html: 'Desde ahora el módulo manda este correo, su WhatsApp y su SMS. Los envíos que ya salieron no cambian.',
            confirmButtonText: 'Publicar',
          })
        ).isConfirmed
      )
        return;
      toast('ok', (await api.publicar(def.clave)).msg);
    });
  const descartar = () =>
    hacer('descartar', async () => {
      if (
        !(
          await confirmar({
            title: '¿Descartar el borrador?',
            html: ficha.publicada ? 'Vuelve el correo publicado.' : 'Vuelve el texto de hoy.',
            confirmButtonText: 'Descartar',
            icon: 'warning',
          })
        ).isConfirmed
      )
        return;
      toast('ok', (await api.descartar(def.clave)).msg);
      setC(ficha.publicada?.contenido ?? ficha.hoy);
      setCambios(false);
      setVer((v) => v + 1);
    });
  const restaurar = async () => {
    if (
      !(
        await confirmar({
          title: '¿Restaurar el texto de hoy?',
          html: 'Se cambia lo que hay en la ficha por el correo que sale hoy. Lo guardado no se toca hasta que pulse «Guardar borrador».',
          confirmButtonText: 'Restaurar',
        })
      ).isConfirmed
    )
      return;
    setC(ficha.hoy);
    setCambios(true);
    setVer((v) => v + 1);
  };
  const prueba = () =>
    hacer('prueba', async () => {
      toast('ok', (await api.prueba(def.clave, c)).msg);
    });

  const v = ficha.borrador ?? ficha.publicada;
  const estado = ficha.borrador
    ? `Borrador · versión ${ficha.borrador.version} · guardado ${fechaHora(ficha.borrador.actualizado_en)}${ficha.publicada ? ` · En uso: versión ${ficha.publicada.version}` : ''}`
    : ficha.publicada
      ? `Publicado · versión ${ficha.publicada.version} · ${fechaHora(ficha.publicada.actualizado_en)}`
      : 'Sin publicar: sale el texto de hoy.';
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <section className="ck-card flex flex-col gap-6 p-6 max-sm:p-4" aria-label={`Correo ${def.etiqueta}`}>
        <div className="flex min-w-0 flex-col gap-2">
          <h2 className="m-0 text-base font-semibold">{def.etiqueta}</h2>
          <p className="m-0 text-sm text-muted-foreground">
            {def.cuando} {estado}
            {cambios ? ' · Cambios sin guardar' : ''}
          </p>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
          <Boton variante="ghost" icono="rotate-ccw" onClick={() => void restaurar()}>
            Restaurar
          </Boton>
          <Boton variante="ghost" icono="flask-conical" ocupado={ocupado === 'prueba'} onClick={() => void prueba()}>
            Enviarme una prueba
          </Boton>
          {ficha.borrador && !cambios && (
            <Boton variante="ghost" icono="trash-2" ocupado={ocupado === 'descartar'} onClick={() => void descartar()}>
              Descartar borrador
            </Boton>
          )}
          {ficha.borrador && !cambios && (
            <Boton variante="soft" icono="check" ocupado={ocupado === 'publicar'} onClick={() => void publicar()}>
              Publicar
            </Boton>
          )}
          <Boton
            variante="primary"
            icono="save"
            ocupado={ocupado === 'guardar'}
            disabled={!cambios && !!v}
            onClick={() => void guardar()}
          >
            Guardar borrador
          </Boton>
        </div>
      </section>
      <div className="grid min-w-0 gap-6 xl:grid-cols-2">
        <section className="ck-card flex min-w-0 flex-col gap-6 p-6 max-sm:p-4" aria-label="Textos del correo">
          <Campo titulo="Asunto">
            <EditorTexto
              key={`a${ver}`}
              inicial={c.asunto}
              datos={def.datos}
              etiqueta="Asunto del correo"
              alto="linea"
              onCambio={(b) => poner({ asunto: unaLinea(b) })}
            />
          </Campo>
          <Campo titulo="Mensaje" ayuda="Los Datos (con fondo) se llenan solos al enviar.">
            <EditorTexto
              key={`c${ver}`}
              inicial={c.cuerpo}
              datos={def.datos}
              etiqueta="Mensaje del correo"
              onCambio={(b) => poner({ cuerpo: b })}
            />
          </Campo>
          {(def.boton || !def.adjunto) && (
          <div className="flex flex-col gap-2">
            {def.boton && (
            <div className="flex items-center pointer-coarse:min-h-12">
              <Interruptor
                checked={c.boton}
                onChange={(e) => poner({ boton: e.target.checked })}
                etiqueta={
                  <span className="flex flex-col">
                    <b>Botón «{def.boton?.texto}»</b>
                    <small className="text-muted-foreground">Un botón grande con el enlace, debajo del mensaje</small>
                  </span>
                }
              />
            </div>
            )}
            {!def.adjunto && (
            <div className="flex items-center pointer-coarse:min-h-12">
              <Interruptor
                checked={c.adjunto}
                onChange={(e) => poner({ adjunto: e.target.checked })}
                etiqueta={
                  <span className="flex flex-col">
                    <b>Adjuntar el PDF</b>
                    <small className="text-muted-foreground">El documento va pegado al correo</small>
                  </span>
                }
              />
            </div>
            )}
          </div>
          )}
          {def.whatsapp !== false && (
          <Campo titulo="WhatsApp" ayuda={AYUDA_WA[def.seccion] ?? 'Mensaje corto; vacío = el de hoy.'}>
            <EditorTexto
              key={`w${ver}`}
              inicial={c.whatsapp.length ? c.whatsapp : [{ tipo: 'parrafo', contenido: [] }]}
              datos={def.datos}
              etiqueta="Mensaje de WhatsApp"
              alto="corto"
              onCambio={(b) => poner({ whatsapp: b })}
            />
          </Campo>
          )}
          {def.sms && (
            <Campo titulo="SMS" ayuda="Hasta 160 caracteres para que vaya en un solo mensaje.">
              <EditorTexto
                key={`s${ver}`}
                inicial={c.sms.length ? c.sms : [{ tipo: 'parrafo', contenido: [] }]}
                datos={def.datos}
                etiqueta="Mensaje SMS"
                alto="corto"
                onCambio={(b) => poner({ sms: b })}
              />
            </Campo>
          )}
        </section>
        <section className="ck-card flex min-w-0 flex-col gap-4 p-6 max-sm:p-4" aria-label="Vista previa del correo">
          <VistaCorreo def={def} contenido={c} marca={marca} />
        </section>
      </div>
    </div>
  );
}
