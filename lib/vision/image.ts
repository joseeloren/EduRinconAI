import sharp from 'sharp';
import {createHash} from 'node:crypto';
export const IMAGE_BYTES=5*1024*1024,IMAGE_PIXELS=12_000_000;
export class ImageError extends Error{constructor(public code:string,public status=400){super(code);}}
export const imageHash=(bytes:Buffer)=>createHash('sha256').update(bytes).digest('hex');
export async function sanitizeImage(bytes:Buffer,mime?:string){
 if(!bytes.length||bytes.length>IMAGE_BYTES)throw new ImageError('IMAGE_SIZE',413);
 const signature=bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))?'png':bytes[0]===255&&bytes[1]===216&&bytes[2]===255?'jpeg':bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'?'webp':null;
 if(!signature||mime&&mime!=='image/'+signature)throw new ImageError('IMAGE_FORMAT');
 if(signature==='png'){for(let at=8;at+12<=bytes.length;){const size=bytes.readUInt32BE(at),kind=bytes.toString('ascii',at+4,at+8);if(size>bytes.length-at-12)throw new ImageError('IMAGE_INVALID');if(kind==='acTL')throw new ImageError('IMAGE_DIMENSIONS');at+=size+12;if(kind==='IEND')break;}}
 if(signature==='webp'){for(let at=12;at+8<=bytes.length;){const size=bytes.readUInt32LE(at+4),kind=bytes.toString('ascii',at,at+4);if(size>bytes.length-at-8)throw new ImageError('IMAGE_INVALID');if(kind==='ANIM'||kind==='ANMF')throw new ImageError('IMAGE_DIMENSIONS');at+=8+size+(size%2);}}
 try{
  const options={limitInputPixels:IMAGE_PIXELS,failOn:'warning' as const};const metadata=await sharp(bytes,options).metadata();
  if(metadata.format!==signature||!metadata.width||!metadata.height||metadata.width>6000||metadata.height>6000||(metadata.pages??1)!==1)throw new ImageError('IMAGE_DIMENSIONS');
  const {data,info}=await sharp(bytes,options).rotate().flatten({background:'#ffffff'}).resize({width:2400,height:2400,fit:'inside',withoutEnlargement:true}).png().toBuffer({resolveWithObject:true});
  if(data.length>8*1024*1024)throw new ImageError('IMAGE_SIZE',413);
  return {bytes:data,width:info.width,height:info.height,originalHash:imageHash(bytes),hash:imageHash(data)};
 }catch(e){if(e instanceof ImageError)throw e;throw new ImageError('IMAGE_INVALID');}
}
export function inlineImage(value:unknown){
 if(typeof value!=='string'||value.length>Math.ceil(IMAGE_BYTES/3)*4+100)throw new ImageError('IMAGE_SIZE',413);
 const m=/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);if(!m||m[2].length%4)throw new ImageError('IMAGE_FORMAT');
 const bytes=Buffer.from(m[2],'base64');if(bytes.toString('base64')!==m[2])throw new ImageError('IMAGE_FORMAT');return {bytes,mime:m[1]};
}
