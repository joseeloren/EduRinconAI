import {ImageError} from '@/lib/vision/image';
import {imagePage,pdfOcr,type DocumentOcr} from '@/lib/vision/documents';
import {ocrAvailable} from '@/lib/vision/ocr';
import { createRequire } from 'node:module';
import mammoth from 'mammoth';
import { CHUNKS_MAX,PDF_PAGES_MAX,TEXT_MAX,digest,IngestionError,validateUpload } from './input';
const pdf=createRequire(import.meta.url)('pdf-parse/lib/pdf-parse.js');
export type Fragment={ordinal:number;content:string;contentHash:string;pageNumber:number|null;section:string};
export async function extractFragments(name:string,bytes:Buffer){
 const signal=AbortSignal.timeout(180000);let ocrData:DocumentOcr|undefined;
 const type=validateUpload(name,bytes);const units:{text:string;page:number|null;section:string}[]=[];let warning:string|null=null;
 try{
  if(type==='pdf'){
   let page=0,size=0,failed=false,limited=false;const empty:number[]=[];
   const result=await pdf(new Uint8Array(bytes),{max:PDF_PAGES_MAX,pagerender:async(data:any)=>{const n=++page;try{const content=await data.getTextContent({normalizeWhitespace:true});let text='',y:number|undefined;for(const item of content.items){text+=(y!==undefined&&y!==item.transform?.[5]?'\n':' ')+(item.str??'');y=item.transform?.[5];if(text.length>TEXT_MAX)throw Error();}size+=text.length;if(size>TEXT_MAX){limited=true;return '';}if(!text.trim())empty.push(n);units.push({text,page:n,section:'Página '+n});return text;}catch{failed=true;return '';}}});
   if(result.numpages>PDF_PAGES_MAX||limited)throw new IngestionError('TEXT_LIMIT');if(failed||units.length!==result.numrender)throw new IngestionError('EXTRACTION_FAILED');if(empty.length){if(ocrAvailable()&&result.numpages<=20){const pages=await pdfOcr(bytes,empty,signal);for(const page of pages){const unit=units.find(u=>u.page===page.page);if(unit){unit.text=page.text;unit.section='Página '+page.page+' OCR · región 0,0,'+page.width+','+page.height;}}ocrData={pages:units.map(u=>pages.find(p=>p.page===u.page)??{page:u.page!,text:u.text,width:0,height:0,hash:digest(u.text),words:[],confidence:100,engine:'pdf-text',revision:'pdf-parse@1.1.1'}),sourceHash:digest(bytes)};warning='OCR_REVIEW_REQUIRED';}else warning='MISSING_PAGE_TEXT';}
  }else if(['png','jpeg','webp'].includes(type)){const page=await imagePage(bytes,1,signal);units.push({text:page.text,page:1,section:'Imagen 1 OCR · región 0,0,'+page.width+','+page.height});ocrData={pages:[page],sourceHash:digest(bytes)};warning='OCR_REVIEW_REQUIRED';
  }else if(type==='docx'){
   const result=await mammoth.extractRawText({buffer:bytes});if(result.value.length>TEXT_MAX)throw new IngestionError('TEXT_LIMIT');result.value.replace(/\r\n/g,'\n').split(/\n+/).forEach((text,i)=>{if(text.trim())units.push({text,page:null,section:'Párrafo '+(i+1)});});
  }else{const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes).replace(/\r\n/g,'\n');if(text.length>TEXT_MAX)throw new IngestionError('TEXT_LIMIT');units.push({text,page:null,section:'Texto'});}
 }catch(error){if(error instanceof IngestionError)throw error;if(error instanceof ImageError)throw new IngestionError(error.code,error.status,['OCR_BUSY','OCR_TIMEOUT','OCR_UNAVAILABLE','OCR_PDF_RENDER'].includes(error.code));throw new IngestionError('EXTRACTION_FAILED');}
 return {fragments:fragmentUnits(units,ocrData?'ocr':type),warning,ocrData};
}
export function fragmentUnits(units:{text:string;page:number|null;section:string}[],type='ocr'){
 const fragments:Fragment[]=[];
 for(const unit of units){for(let start=0;start<unit.text.length;start+=1050){const end=Math.min(start+1200,unit.text.length);const content=unit.text.slice(start,end).trim();if(content){const line=unit.text.slice(0,start).split('\n').length;const section=type==='txt'?'Líneas '+line+'–'+(line+unit.text.slice(start,end).split('\n').length-1):unit.section;fragments.push({ordinal:fragments.length,content,contentHash:digest(content),pageNumber:unit.page,section});}if(fragments.length>CHUNKS_MAX)throw new IngestionError('TEXT_LIMIT');if(end===unit.text.length)break;}}
 if(type!=='ocr'&&!['png','jpeg','webp'].includes(type)&&fragments.reduce((sum,f)=>sum+f.content.length,0)<10)throw new IngestionError('NO_TEXT');
 return fragments;
}
