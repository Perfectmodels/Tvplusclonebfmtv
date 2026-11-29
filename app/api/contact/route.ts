import {fail} from '../../../lib/api/response';
export const dynamic='force-dynamic';
export async function POST(){return fail('Utilisez le formulaire WhatsApp sur /contacts.',410,'UNAVAILABLE');}
