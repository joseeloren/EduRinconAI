import sharp from 'sharp';
import {compactAvatar} from './compact';
import {createHash} from 'node:crypto';
import {validateAvatar,AvatarError} from './validate';
/** Offline migration only. Originals are retained unchanged; candidates still pass the normal validator. */
export async function legacyCandidate(bytes:Buffer,filename:string,maxTextureSize:512|1024=1024){
 const originalSha256=createHash('sha256').update(bytes).digest('hex');
 bytes=Buffer.from(compactAvatar(bytes));
 const reject=()=>{throw new AvatarError(422,'Contenedor heredado no admitido para optimización.');};
 if(bytes.length<28||bytes.length>104857600||bytes.toString('ascii',0,4)!=='glTF'||bytes.readUInt32LE(4)!==2||bytes.readUInt32LE(8)!==bytes.length)reject();
 const length=bytes.readUInt32LE(12);if(length>1048576||length%4||bytes.readUInt32LE(16)!==0x4e4f534a||20+length+8>bytes.length)reject();
 const doc=JSON.parse(bytes.toString('utf8',20,20+length));let keys=0;const walk=(v:any,depth=0)=>{if(depth>32||++keys>100000)reject();if(v&&typeof v==='object')for(const [k,x] of Object.entries(v)){if(['uri','__proto__','constructor','prototype'].includes(k))reject();walk(x,depth+1);}};walk(doc);
 const at=20+length;if(bytes.readUInt32LE(at+4)!==0x004e4942||at+8+bytes.readUInt32LE(at)!==bytes.length||doc.buffers?.length!==1||!Array.isArray(doc.bufferViews)||doc.bufferViews.length>2048||(doc.images?.length??0)>8)reject();
 const bin=bytes.subarray(at+8),parts:Buffer[]=[];let offset=0;
 // Lossless downcast of exclusively owned uint32 index views; never change geometry or morph deltas.
 const references=new Map<number,number>();const indexOwners:any[]=[];
 for(const a of doc.accessors??[]){if(a.bufferView!==undefined)references.set(a.bufferView,(references.get(a.bufferView)??0)+1);if(a.sparse){for(const r of [a.sparse.indices,a.sparse.values])references.set(r.bufferView,(references.get(r.bufferView)??0)+1);indexOwners.push({ref:a.sparse.indices,count:a.sparse.count,limit:a.count});}if(a.type==='SCALAR')indexOwners.push({ref:a,count:a.count,limit:65536});}
 for(const image of doc.images??[])references.set(image.bufferView,(references.get(image.bufferView)??0)+1);
 const replacements=new Map<number,Buffer>();let narrowedIndices=0;
 for(const {ref,count,limit} of indexOwners){const v=doc.bufferViews[ref.bufferView];if(ref.componentType!==5125||!Number.isInteger(count)||count<1||count>300000||!v||references.get(ref.bufferView)!==1||(ref.byteOffset??0)!==0||v.byteStride!==undefined||v.byteLength!==count*4)continue;
  const start=v.byteOffset??0;if(!Number.isInteger(start)||start<0||start+v.byteLength>bin.length)reject();const indices=Array.from({length:count},(_,i)=>bin.readUInt32LE(start+i*4));if(indices.some(n=>n>65535||n>=limit))continue;
  const next=Buffer.alloc(count*2);indices.forEach((n,i)=>next.writeUInt16LE(n,i*2));ref.componentType=5123;replacements.set(ref.bufferView,next);narrowedIndices++;
 }
 let firstPersonBoneCorrected=false;const vrm0=doc.extensions?.VRM,head=vrm0?.humanoid?.humanBones?.find((b:any)=>b.bone==='head')?.node;
 if(vrm0?.firstPerson&&Number.isInteger(head)&&vrm0.firstPerson.firstPersonBone!==head){vrm0.firstPerson.firstPersonBone=head;firstPersonBoneCorrected=true;}
const imageViews=new Map<number,any[]>();for(const image of doc.images??[]){const group=imageViews.get(image.bufferView)??[];group.push(image);imageViews.set(image.bufferView,group);}
 for(let i=0;i<doc.bufferViews.length;i++){
  const view=doc.bufferViews[i],start=view.byteOffset??0;if(view.buffer!==0||!Number.isInteger(start)||!Number.isInteger(view.byteLength)||start<0||view.byteLength<1||start+view.byteLength>bin.length)reject();let content=replacements.get(i)??bin.subarray(start,start+view.byteLength);
  const images=imageViews.get(i);if(images){if((doc.accessors??[]).some((a:any)=>a.bufferView===i))reject();const png=content.subarray(0,8).toString('hex')==='89504e470d0a1a0a',jpeg=content.subarray(0,3).toString('hex')==='ffd8ff',webp=content.toString('ascii',0,4)==='RIFF'&&content.toString('ascii',8,12)==='WEBP';if(!png&&!jpeg&&!webp)reject();const metadata=await sharp(content,{limitInputPixels:67108864,animated:true}).metadata();if((metadata.pages??1)>1)reject();content=await sharp(content,{limitInputPixels:67108864}).resize({width:maxTextureSize,height:maxTextureSize,fit:'inside',withoutEnlargement:true}).png({compressionLevel:9}).toBuffer();for(const image of images)image.mimeType='image/png';}
  view.byteOffset=offset;view.byteLength=content.length;parts.push(content);offset+=content.length;const pad=(4-offset%4)%4;if(pad){parts.push(Buffer.alloc(pad));offset+=pad;}
 }
 doc.buffers[0].byteLength=offset;const json=Buffer.from(JSON.stringify(doc)),jsonPad=Buffer.alloc((4-json.length%4)%4,32),header=Buffer.alloc(20),chunk=Buffer.alloc(8);header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(20+json.length+jsonPad.length+8+offset,8);header.writeUInt32LE(json.length+jsonPad.length,12);header.writeUInt32LE(0x4e4f534a,16);chunk.writeUInt32LE(offset);chunk.writeUInt32LE(0x004e4942,4);const candidate=Buffer.concat([header,json,jsonPad,chunk,...parts]);const validated=await validateAvatar(candidate,filename);
 return {candidate,...validated,originalSha256,corrections:{maxTextureSize,narrowedIndices,firstPersonBoneCorrected,preservedMorphTargets:(doc.meshes??[]).reduce((n:number,m:any)=>n+(m.primitives??[]).reduce((x:number,p:any)=>x+(p.targets?.length??0),0),0)},declaredLicense:doc.extensions?.VRM?.meta?.licenseName??doc.extensions?.VRMC_vrm?.meta?.licenseUrl??null};
}
