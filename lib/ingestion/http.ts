import {ImageError} from '@/lib/vision/image';
import {imageMessage} from '@/lib/vision/messages';
import { IngestionError,errorMessages } from './input';
export const response=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
export function ingestionFailure(error:unknown){return error instanceof ImageError?response({error:imageMessage(error.code),code:error.code},error.status):error instanceof IngestionError?response({error:errorMessages[error.code]??'No se pudo procesar el documento.',code:error.code},error.status):response({error:'No se pudo completar la operación documental. Revisa la conexión y las migraciones.'},503);}
