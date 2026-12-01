/** Bounded, local conversion: discard editor extras and unused GLB morphs; retain VRM expressions. */
export function compactAvatar(input:Uint8Array,keepVisemes=false){
 const view=new DataView(input.buffer,input.byteOffset,input.byteLength),decoder=new TextDecoder();
 if(input.length<28||input.length>104857600||view.getUint32(0,true)!==0x46546c67||view.getUint32(4,true)!==2||view.getUint32(8,true)!==input.length)throw Error('Contenedor no admitido.');
 const length=view.getUint32(12,true),at=20+length;if(length>67108864||length%4||view.getUint32(16,true)!==0x4e4f534a||at+8>input.length||view.getUint32(at+4,true)!==0x004e4942||at+8+view.getUint32(at,true)!==input.length)throw Error('Contenedor no admitido.');
 const doc=JSON.parse(decoder.decode(input.subarray(20,at)));
 const visemeMeshes=new Map<any,string[]>();
 if(keepVisemes)for(const mesh of doc.meshes??[]){
  const names=mesh.extras?.targetNames;
  if(Array.isArray(names)&&names.length&&names.every(name=>typeof name==='string'&&/^viseme_[a-z]+$/i.test(name)))visemeMeshes.set(mesh,names);
 }
 let visited=0;function strip(v:any,depth=0){if(depth>48||++visited>100000)throw Error('Metadatos excesivos.');if(v&&typeof v==='object'){delete v.extras;for(const [key,x] of Object.entries(v)){if(['uri','__proto__','constructor','prototype'].includes(key))throw Error('Recursos externos o metadatos ejecutables no admitidos.');strip(x,depth+1);}}}strip(doc);
 const vrm=Boolean(doc.extensions?.VRM||doc.extensions?.VRMC_vrm);
 if(!vrm){
  for(const mesh of doc.meshes??[]){
   const names=visemeMeshes.get(mesh);
   if(names){mesh.extras={targetNames:names};continue;}
   delete mesh.weights;for(const p of mesh.primitives??[])delete p.targets;
  }
  for(const node of doc.nodes??[])if(!visemeMeshes.has(doc.meshes?.[node.mesh]))delete node.weights;
  delete doc.animations;
 }
 // Some historical exports contain a short, unused secondary UV channel. Never remove one used by a material.
 const coordinates=new Set<number>([0]);function materialCoordinates(v:any){if(v&&typeof v==='object'){if(Number.isInteger(v.texCoord))coordinates.add(v.texCoord);for(const x of Object.values(v))materialCoordinates(x);}}materialCoordinates(doc.materials);
 for(const mesh of doc.meshes??[])for(const p of mesh.primitives??[])for(const key of Object.keys(p.attributes??{})){const match=/^TEXCOORD_(\d+)$/.exec(key);if(match&&!coordinates.has(Number(match[1]))&&doc.accessors?.[p.attributes[key]]?.count!==doc.accessors?.[p.attributes.POSITION]?.count)delete p.attributes[key];}
 const refs:any[]=[];for(const mesh of doc.meshes??[])for(const p of mesh.primitives??[]){for(const k of Object.keys(p.attributes??{}))refs.push([p.attributes,k]);if(p.indices!==undefined)refs.push([p,'indices']);for(const t of p.targets??[])for(const k of Object.keys(t))refs.push([t,k]);}for(const s of doc.skins??[])if(s.inverseBindMatrices!==undefined)refs.push([s,'inverseBindMatrices']);for(const a of doc.animations??[])for(const s of a.samplers??[])refs.push([s,'input'],[s,'output']);
 const ids=[...new Set<number>(refs.map(([o,k])=>o[k]))].sort((a,b)=>a-b),mapping=new Map(ids.map((id,i)=>[id,i]));const accessors=ids.map(id=>doc.accessors?.[id]);if(accessors.some(a=>!a))throw Error('Accesor no disponible.');for(const [o,k] of refs)o[k]=mapping.get(o[k]);doc.accessors=accessors;
 const viewRefs=[...accessors,...accessors.flatMap(a=>a.sparse?[a.sparse.indices,a.sparse.values]:[]),...doc.images??[]].filter(a=>a.bufferView!==undefined),viewIds=[...new Set<number>(viewRefs.map(a=>a.bufferView))].sort((a,b)=>a-b),viewMap=new Map(viewIds.map((id,i)=>[id,i]));const bin=input.subarray(at+8),parts:Uint8Array[]=[];let offset=0;
 doc.bufferViews=viewIds.map(id=>{const original=doc.bufferViews?.[id],start=original?.byteOffset??0,size=original?.byteLength;if(original?.buffer!==0||!Number.isInteger(start)||!Number.isInteger(size)||start<0||size<1||start+size>bin.length)throw Error('Vista no disponible.');const data=bin.subarray(start,start+size),next={...original,byteOffset:offset};parts.push(data);offset+=size;const pad=(4-offset%4)%4;if(pad){parts.push(new Uint8Array(pad));offset+=pad;}return next;});for(const r of viewRefs)r.bufferView=viewMap.get(r.bufferView);doc.buffers=[{byteLength:offset}];
 const json=new TextEncoder().encode(JSON.stringify(doc));if(json.length>1048576)throw Error('Metadatos excesivos.');const jsonLength=json.length+(4-json.length%4)%4,out=new Uint8Array(28+jsonLength+offset),header=new DataView(out.buffer);header.setUint32(0,0x46546c67,true);header.setUint32(4,2,true);header.setUint32(8,out.length,true);header.setUint32(12,jsonLength,true);header.setUint32(16,0x4e4f534a,true);out.fill(32,20,20+jsonLength);out.set(json,20);header.setUint32(20+jsonLength,offset,true);header.setUint32(24+jsonLength,0x004e4942,true);let pos=28+jsonLength;for(const p of parts){out.set(p,pos);pos+=p.length;}return out;
}
