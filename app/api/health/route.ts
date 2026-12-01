// Liveness only: dependency diagnostics require an administrator session.
export async function GET() {
    return Response.json({status:'alive'},{headers:{'Cache-Control':'no-store'}});
}
