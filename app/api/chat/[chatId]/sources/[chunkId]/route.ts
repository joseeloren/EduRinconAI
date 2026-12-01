import { auth } from '@/auth';
import { db } from '@/db';
import { assistantRuns,assistantVersions } from '@/db/schema';
import { ownedChat,validId } from '@/lib/auth/access';
import { eq,and } from 'drizzle-orm';
import { assistantConfigSchema } from '@/lib/assistants/config';
import { sourceStillAvailable } from '@/lib/rag/service';
import type { Evidence } from '@/lib/rag/policy';
import { recordUsage } from '@/lib/learning/service';
export async function GET(request:Request,{params}:{params:Promise<{chatId:string;chunkId:string}>}){
 const session=await auth();if(!session?.user)return Response.json({error:'Unauthorized'},{status:401});
 const {chatId,chunkId}=await params;const runId=new URL(request.url).searchParams.get('runId');
 if(!validId(chatId)||!validId(chunkId)||!validId(runId))return Response.json({error:'Fuente no disponible'},{status:404});
 const chat=await ownedChat(session.user,chatId);if(!chat)return Response.json({error:'Fuente no disponible'},{status:404});
 const run=await db.query.assistantRuns.findFirst({where:and(eq(assistantRuns.id,runId!),eq(assistantRuns.chatId,chatId))});
 const data=run?.retrieval as Evidence|null;const source=data?.status==='grounded'?data.sources.find(s=>s.chunkId===chunkId):undefined;
 const version=run?await db.query.assistantVersions.findFirst({where:and(eq(assistantVersions.id,run.versionId),eq(assistantVersions.assistantId,chat.assistantId))}):null;
 if(!source||!version||!await sourceStillAvailable(chat.assistantId,assistantConfigSchema.parse(version.config),source))return Response.json({error:'Fuente retirada o no disponible en tu ámbito'},{status:404});
 const eventId=new URL(request.url).searchParams.get('eventId');
 if(validId(eventId))await recordUsage(session.user,chatId,'source:'+eventId,'SOURCE_OPENED').catch(()=>{});
 return Response.json({source},{headers:{'Cache-Control':'private, no-store'}});
}
