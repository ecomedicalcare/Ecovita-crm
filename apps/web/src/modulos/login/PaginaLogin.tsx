import { useRef, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { loginSchema } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { ErrorApi } from '@/lib/api';

export function PaginaLogin() {
  const { entrar, estado } = useAuth();
  const navegar = useNavigate();
  const desde = (useLocation().state as { desde?: string } | null)?.desde ?? '/';
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const formulario = useRef<HTMLFormElement>(null);

  if (estado === 'autenticado') return <Navigate to={desde} replace />;

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);
    const datos = loginSchema.safeParse({ usuario: form.get('usuario'), password: form.get('password') });
    if (!datos.success) {
      setError(datos.error.issues[0]?.message ?? 'Revisa los datos');
      return;
    }
    setEnviando(true);
    try {
      const r = await entrar(datos.data);
      if (r === '2fa') setError('Tu cuenta tiene verificación en dos pasos. Esta pantalla aún no está migrada.');
      else navegar(desde, { replace: true });
    } catch (err) {
      setError(err instanceof ErrorApi ? err.message : 'No se pudo conectar con el servidor');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="grid min-h-dvh place-items-center px-4">
      <form
        ref={formulario}
        onSubmit={enviar}
        // Convención del CRM: los ck-btn no son type="submit" (main.css pinta de azul todo submit); Enter envía igual
        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), formulario.current?.requestSubmit())}
        className="w-full max-w-sm rounded-2xl border border-borde bg-superficie p-6 shadow-xl shadow-black/5"
        noValidate
      >
        <h1 className="mb-1 text-2xl font-bold text-marca">Ecovita CRM</h1>
        <p className="mb-6 text-sm text-texto-suave">Inicia sesión para continuar</p>

        <label className="mb-1 block text-sm font-medium" htmlFor="usuario">
          Usuario o correo
        </label>
        <input
          id="usuario"
          name="usuario"
          autoComplete="username"
          maxLength={190}
          required
          className="mb-4 w-full rounded-xl border border-borde bg-transparent px-3 py-2 outline-none focus:border-marca focus:ring-2 focus:ring-marca/30"
        />

        <label className="mb-1 block text-sm font-medium" htmlFor="password">
          Contraseña
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          maxLength={200}
          required
          className="mb-4 w-full rounded-xl border border-borde bg-transparent px-3 py-2 outline-none focus:border-marca focus:ring-2 focus:ring-marca/30"
        />

        {error && (
          <p role="alert" className="mb-4 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}

        <button type="button" onClick={() => formulario.current?.requestSubmit()} disabled={enviando} className={`ck-btn ck-btn--primary ck-btn--lg w-full ${enviando ? 'is-busy' : ''}`}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}
