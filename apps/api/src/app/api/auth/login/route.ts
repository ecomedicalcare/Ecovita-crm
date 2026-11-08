import { Op } from 'sequelize';
import { loginSchema, type Login2faPendiente } from '@ecomedicc/shared';
import { modelos } from '@/models';
import { HttpError, ipDe, json, responderError } from '@/lib/http';
import { hashRelleno, verificarPassword } from '@/lib/auth/password';
import { emitirSesion } from '@/lib/auth/sesion';

export const runtime = 'nodejs';

// TODO(migración): leer la política real de `seg_politica()` del CRM PHP (intentos y segundos de bloqueo).
const MAX_INTENTOS = 5;
const BLOQUEO_MS = 15 * 60 * 1000;

const CREDENCIALES_MAL = new HttpError(401, 'Usuario o contraseña incorrectos', 'credenciales');

export async function POST(req: Request) {
  try {
    const { usuario, password } = loginSchema.parse(await req.json());
    const { AdminUser } = modelos();

    const user = await AdminUser.findOne({
      where: { [Op.or]: [{ username: usuario }, { email: usuario }] },
    });

    if (!user) {
      await verificarPassword(password, await hashRelleno()); // mismo tiempo que un usuario real
      throw CREDENCIALES_MAL;
    }

    if (user.bloqueadoHasta && user.bloqueadoHasta.getTime() > Date.now()) {
      throw new HttpError(423, 'Cuenta bloqueada temporalmente por intentos fallidos', 'bloqueada');
    }

    if (!(await verificarPassword(password, user.password))) {
      const intentos = (user.intentosFallidos ?? 0) + 1;
      await user.update({
        intentosFallidos: intentos,
        bloqueadoHasta: intentos >= MAX_INTENTOS ? new Date(Date.now() + BLOQUEO_MS) : null,
      });
      throw CREDENCIALES_MAL;
    }

    if (Number(user.isActive) !== 1) throw new HttpError(403, 'La cuenta está desactivada', 'inactiva');

    if (user.intentosFallidos || user.bloqueadoHasta) {
      await user.update({ intentosFallidos: 0, bloqueadoHasta: null });
    }

    if (Number(user.twoFactorEnabled) === 1) {
      // TODO(migración): endpoint /api/auth/2fa con token temporal firmado (5 min), igual que `verificar-2fa.php`.
      return json<Login2faPendiente>({ requiere2fa: true }, { status: 202 });
    }

    const sesion = await emitirSesion(user, { ip: ipDe(req), userAgent: req.headers.get('user-agent') });
    return json(sesion);
  } catch (e) {
    return responderError(e);
  }
}
