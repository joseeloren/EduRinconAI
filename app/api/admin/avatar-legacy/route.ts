import {auth} from '@/auth';
import {legacyCatalogue} from '@/lib/avatars/legacy-store';
import {AvatarError} from '@/lib/avatars/validate';
export async function GET(){const session=await auth();if(!session?.user)return new Response('Unauthorized',{status:401});try{return Response.json(await legacyCatalogue(session.user),{headers:{'Cache-Control':'private, no-store'}});}catch(e){return new Response('Forbidden',{status:e instanceof AvatarError?e.status:403});}}
