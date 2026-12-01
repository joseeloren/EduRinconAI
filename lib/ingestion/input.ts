import { createHash } from 'node:crypto';
export const FILE_MAX=10*1024*1024, TEXT_MAX=2_000_000, CHUNKS_MAX=1000, PDF_PAGES_MAX=200;
export class IngestionError extends Error {constructor(public code:string,public status=400,public retryable=false){super(code);}}
export const digest=(data:Buffer|string)=>createHash('sha256').update(data).digest('hex');
export function validateUpload(name:string,bytes:Buffer):'pdf'|'docx'|'txt'|'png'|'jpeg'|'webp'{
 if(!name||name.length>255||/[\\/\x00-\x1f]/.test(name)||!bytes.length||bytes.length>FILE_MAX)throw new IngestionError('INVALID_FILE');
 const type=name.split('.').at(-1)?.toLowerCase();
 if(['png','jpg','jpeg','webp'].includes(type??'')){if(bytes.length>5*1024*1024)throw new IngestionError('INVALID_FILE');return type==='jpg'?'jpeg':type as 'png'|'jpeg'|'webp';}
 if(type==='pdf'){if(!bytes.subarray(0,8).toString('ascii').startsWith('%PDF-'))throw new IngestionError('INVALID_PDF');return 'pdf';}
 if(type==='docx'){validateDocx(bytes);return 'docx';}
 if(type==='txt'){try{const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);if(/\x00/.test(text))throw Error();}catch{throw new IngestionError('INVALID_UTF8');}return 'txt';}
 throw new IngestionError('UNSUPPORTED_TYPE');
}
export function validateDocx(bytes:Buffer){
 if(bytes.length<22)throw new IngestionError('INVALID_DOCX');
 if(bytes.readUInt32LE(0)!==0x04034b50)throw new IngestionError('INVALID_DOCX');
 let end=-1;for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(bytes.readUInt32LE(i)===0x06054b50){end=i;break;}
 if(end<0||bytes.readUInt16LE(end+4)||bytes.readUInt16LE(end+6))throw new IngestionError('INVALID_DOCX');
 const count=bytes.readUInt16LE(end+10),offset=bytes.readUInt32LE(end+16);if(!count||count>2048||offset>=end)throw new IngestionError('DOCX_LIMIT');
 let at=offset,total=0;const names=new Set<string>();
 for(let n=0;n<count;n++){
  if(at+46>end||bytes.readUInt32LE(at)!==0x02014b50)throw new IngestionError('INVALID_DOCX');
  const flags=bytes.readUInt16LE(at+8),compressed=bytes.readUInt32LE(at+20),expanded=bytes.readUInt32LE(at+24),length=bytes.readUInt16LE(at+28),extra=bytes.readUInt16LE(at+30),comment=bytes.readUInt16LE(at+32);
  if(flags&1||compressed===0xffffffff||expanded===0xffffffff||at+46+length+extra+comment>end)throw new IngestionError('DOCX_LIMIT');
  const name=bytes.subarray(at+46,at+46+length).toString('utf8');if(name.includes('..')||name.startsWith('/')||name.includes('\\')||name.endsWith('.bin')||names.has(name))throw new IngestionError('INVALID_DOCX');names.add(name);total+=expanded;
  if(total>20*1024*1024||expanded>Math.max(compressed,1)*200)throw new IngestionError('DOCX_LIMIT');at+=46+length+extra+comment;
 }
 if(!names.has('word/document.xml')||!names.has('[Content_Types].xml'))throw new IngestionError('INVALID_DOCX');
}
export { errorMessages } from './messages';
