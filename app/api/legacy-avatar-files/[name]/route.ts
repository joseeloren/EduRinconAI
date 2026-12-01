import {auth} from '@/auth';
import {legacyOriginal} from '@/lib/avatars/legacy-store';
import {AvatarError} from '@/lib/avatars/validate';
export const runtime='nodejs';
export async function GET(request:Request,{params}:{params:Promise<{name:string}>}){const session=await auth();if(!session?.user)return new Response('Unauthorized',{status:401});const name=(await params).name;if(!/^avatar-[\d-]+\.(glb|vrm)$/.test(name))return new Response('Not found',{status:404});try{const row=await legacyOriginal(session.user,name);return new Response(new Uint8Array(row.original),{headers:{'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="'+name+'"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"}});}catch(e){return new Response('Not found',{status:e instanceof AvatarError?e.status:404});}}
