import { auth } from '@/auth';
import { BULK_TEMPLATE, CSV_MAX_BYTES } from '@/lib/users/bulk-csv';
import { BulkError, bulkInput, importUsers, previewUsers } from '@/lib/users/bulk-import';
export const runtime='nodejs';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const response=(body:unknown,status=200)=>Response.json(body,{status,headers});

export async function GET() {
    const session=await auth();
    if(!session?.user)return response({error:'Inicia sesión.'},401);
    if(session.user.role!=='ADMIN')return response({error:'Acceso denegado.'},403);
    return new Response(BULK_TEMPLATE,{headers:{...headers,'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="plantilla-usuarios.csv"'}});
}
async function limitedJson(request:Request) {
    const reader=request.body?.getReader();if(!reader)throw new BulkError(400,'Falta el archivo CSV.');
    const chunks:Uint8Array[]=[];let size=0;
    try {
        while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>CSV_MAX_BYTES*3){await reader.cancel();throw new BulkError(413,'La petición supera el tamaño permitido.');}chunks.push(value);}
    } finally {reader.releaseLock();}
    const bytes=new Uint8Array(size);let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.length;}
    try {return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw new BulkError(400,'La petición debe contener JSON válido en UTF-8.');}
}
export async function POST(request:Request) {
    const session=await auth();
    if(!session?.user)return response({error:'Inicia sesión.'},401);
    if(session.user.role!=='ADMIN')return response({error:'Solo el administrador puede importar usuarios.'},403);
    try {
        const parsed=bulkInput.safeParse(await limitedJson(request));
        if(!parsed.success)return response({error:'Revisa el centro, el curso y el archivo CSV (máximo 256 KB).'},400);
        if(parsed.data.mode==='preview'){
            const preview=await previewUsers(parsed.data);
            return response({preview},preview.valid?200:422);
        }
        const receipt=await importUsers(session.user.id,parsed.data);
        return response({receipt},receipt.replayed?200:201);
    } catch(error){
        if(error instanceof BulkError)return response({error:error.message,...(error.preview?{preview:error.preview}:{})},error.status);
        const problem=error as {code?:string;cause?:{code?:string}};
        if(problem.code==='23505'||problem.cause?.code==='23505')return response({error:'Un usuario se ha creado durante la revisión. No se importó el lote; vuelve a revisarlo.'},409);
        return response({error:'No se pudo importar el lote. No se han creado cuentas parciales; comprueba la conexión y las migraciones.'},503);
    }
}
