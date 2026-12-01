import { auth } from '@/auth';
import { getOperations } from '@/lib/operations/status';

export async function GET() {
    const session=await auth();
    if(session?.user?.role!=='ADMIN')return Response.json({error:'No autorizado'},{status:403});
    return Response.json(await getOperations(),{headers:{'Cache-Control':'private, no-store'}});
}
