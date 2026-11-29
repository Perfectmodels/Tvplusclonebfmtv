import {ok,fail} from '../../../lib/api/response';
export const dynamic='force-dynamic';
export async function GET(){return ok({channel:'https://l.tvplusafrique.com/xw7b'});}
export async function POST(){return fail('Suivez désormais TV+ Afrique sur WhatsApp : /newsletters.',410,'UNAVAILABLE');}
