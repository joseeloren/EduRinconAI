import {auth} from '@/auth';
import {avtrPortrait} from '@/lib/avatars/avtr1-client';

export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function GET(request:Request){
    if(!(await auth())?.user)return new Response(null,{status:401});
    const portrait=await avtrPortrait(request.signal);
    if(!portrait)return new Response(null,{status:503});
    return new Response(new Uint8Array(portrait),{headers:{
        'Content-Type':'image/png',
        'Cache-Control':'private, max-age=300',
        'X-Content-Type-Options':'nosniff',
    }});
}
