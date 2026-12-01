import {db} from '@/db';
import {chatImages} from '@/db/schema';
import {eq,and} from 'drizzle-orm';
import {ownedChat,validId,type Principal} from '@/lib/auth/access';
import {ImageError,inlineImage,sanitizeImage} from './image';
import {analyzeChatImage,type OcrResult} from './ocr';
import {imageObservation,usableImageObservation} from './observation';
import type {AdmissionTicket} from '@/lib/inference/admission';
type Incoming={role:string;content:string;experimental_attachments?:any[]};
export async function ownedImage(actor:Principal,chatId:string,id:string){
 if(!validId(id)||!validId(chatId)||!await ownedChat(actor,chatId))throw new ImageError('IMAGE_NOT_FOUND',404);
 const image=await db.query.chatImages.findFirst({where:and(eq(chatImages.id,id),eq(chatImages.chatId,chatId))});if(!image)throw new ImageError('IMAGE_NOT_FOUND',404);return image;
}
export function checkAttachments(incoming:Incoming[],mode:string,greeting:boolean){
 const all=incoming.flatMap(m=>m.experimental_attachments??[]);if(all.length>20)throw new ImageError('IMAGE_LIMIT');
 const last=incoming.at(-1);if((last?.experimental_attachments?.length??0)>2)throw new ImageError('IMAGE_LIMIT');
 if(mode==='vision'&&all.length>2)throw new ImageError('IMAGE_LIMIT');
 if(all.length&&(!['ocr','vision'].includes(mode)||greeting))throw new ImageError('IMAGE_DISABLED');
 for(const message of incoming){if(message.experimental_attachments&&!Array.isArray(message.experimental_attachments))throw new ImageError('IMAGE_FORMAT');for(const image of message.experimental_attachments??[])if(message.role!=='user'||typeof image?.url!=='string'||!image.url.startsWith('data:')&&!/^\/api\/chat\/[0-9a-f-]{36}\/images\/[0-9a-f-]{36}$/i.test(image.url))throw new ImageError('IMAGE_FORMAT');}
}
export async function prepareImages(actor:Principal,chatId:string,runId:string,incoming:Incoming[],ticket:AdmissionTicket,mode:'ocr'|'vision'='ocr'){
 const modelMessages:any[]=[];const output:Incoming[]=[];let readable=true;const latest=incoming.at(-1);
 for(const message of incoming){let context='';const attachments=[];const visuals:any[]=[];
  for(const image of message.experimental_attachments??[]){let record;
   if(image.url.startsWith('data:')){
    // Historical inline images must be reattached explicitly; never trust client-supplied OCR.
    if(message!==latest)throw new ImageError('IMAGE_FORMAT');
    const input=inlineImage(image.url),normal=await sanitizeImage(input.bytes,input.mime);const ocr=mode==='vision'?{mode:'vision',text:'',confidence:0,words:[],engine:'provider-image-input',revision:'image-input-v1'}:await analyzeChatImage(normal.bytes,message.content,ticket.signal);await ticket.assert();
    record={...await ticket.commitImage({...normal,ocr}),bytes:normal.bytes};
   }else{const parts=image.url.split('/');if(parts[3]!==chatId)throw new ImageError('IMAGE_NOT_FOUND',404);record=await ownedImage(actor,chatId,parts[5]);}
   const ocr=record.ocr as OcrResult&{mode?:string};if((ocr.mode??'ocr')!==mode)throw new ImageError('IMAGE_FORMAT');const usable=usableImageObservation(ocr);if(mode==='ocr'&&message===latest&&!usable)readable=false;
   if(mode==='vision')visuals.push({type:'image',image:record.bytes,mimeType:'image/png'});else context+='\n\n'+imageObservation(ocr);
   attachments.push({name:mode==='vision'?'imagen-visual.png':'imagen-ocr.png',contentType:'image/png',url:'/api/chat/'+chatId+'/images/'+record.id});
  }
  output.push({...message,content:message.content+context,experimental_attachments:attachments});
  modelMessages.push({role:message.role,content:visuals.length?[{type:'text',text:message.content},...visuals]:message.content+context});
 }
 return {messages:output,modelMessages:modelMessages.filter(m=>m.content!=='[[INTRODUCE_YOURSELF]]'),readable,attachments:output.at(-1)?.experimental_attachments??[]};
}
