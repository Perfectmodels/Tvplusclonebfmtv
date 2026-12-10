import { getTvplusV2PublicClient } from '../../../lib/db/v2-public';
import { ok, fail } from '../../../lib/api/response';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const db = getTvplusV2PublicClient();
    const { error } = await db.from('categories').select('id', { head: true }).limit(1);
    if (!error) return ok({ status: 'ok', database: 'ready', provider: 'supabase' });
  } catch {
    // Configuration absente ou connexion interrompue.
  }
  return fail('Base éditoriale indisponible.', 503, 'UNAVAILABLE');
}
