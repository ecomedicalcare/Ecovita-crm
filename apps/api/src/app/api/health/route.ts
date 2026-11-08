import { sequelize } from '@/lib/db';
import { json } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await sequelize().authenticate();
    return json({ ok: true, db: 'ok' });
  } catch {
    return json({ ok: false, db: 'sin conexión' }, { status: 503 });
  }
}
