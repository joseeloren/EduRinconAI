import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {sanitizeImage,ImageError} from './image';
import {recognizeImage,type OcrResult} from './ocr';
const exec=promisify(execFile);
export type OcrPage=OcrResult&{page:number;width:number;height:number;hash:string};
export type DocumentOcr={pages:OcrPage[];sourceHash?:string;reviewedBy?:string;reviewedAt?:string;sourceVersionId?:string};
export async function imagePage(bytes:Buffer,page:number,signal:AbortSignal):Promise<OcrPage>{const normalized=await sanitizeImage(bytes);const result=await recognizeImage(normalized.bytes,signal);return {...result,page,width:normalized.width,height:normalized.height,hash:normalized.hash};}
export async function pdfOcr(bytes:Buffer,pages:number[],signal:AbortSignal){
 if(pages.length>20||pages.some(p=>!Number.isInteger(p)||p<1||p>20))throw new ImageError('OCR_PAGE_LIMIT',413);
 const folder=await fs.mkdtemp(path.join(os.tmpdir(),'mentoria-ocr-'));const result:OcrPage[]=[];
 try{
  const input=path.join(folder,'input.pdf');await fs.writeFile(input,bytes);
  for(const page of pages){signal.throwIfAborted();const prefix=path.join(folder,'page');
   try{await exec(process.env.OCR_PDFTOPPM||'pdftoppm',['-f',String(page),'-l',String(page),'-singlefile','-scale-to','2400','-png',input,prefix],{windowsHide:true,timeout:30000,maxBuffer:100000,signal});}
   catch{signal.throwIfAborted();throw new ImageError('OCR_PDF_RENDER',503);}
   result.push(await imagePage(await fs.readFile(prefix+'.png'),page,signal));
  }
  return result;
 }finally{const resolved=path.resolve(folder),temp=path.resolve(os.tmpdir())+path.sep;if(!resolved.startsWith(temp)||!path.basename(resolved).startsWith('mentoria-ocr-'))throw Error('Unsafe temporary OCR directory');await fs.rm(resolved,{recursive:true,force:true});}
}
