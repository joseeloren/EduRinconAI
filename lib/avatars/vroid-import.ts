/** Read bounded, inert VRM metadata. This never renders the model or fetches URLs. */
import {MAX_VRM_BYTES,MAX_VRM_JSON_BYTES} from './limits';
export type VRoidSummary={version:'0.0'|'1.0';title:string;authors:string[];permissions:string[]};
const text=(value:unknown,max=120)=>typeof value==='string'?value.replace(/[\u0000-\u001f\u007f-\u009f]/g,' ').trim().slice(0,max):'';
export function inspectVRoid(bytes:Uint8Array):VRoidSummary{
 const fail=(message='Selecciona una exportación VRM 0.0 o 1.0 válida de VRoid Studio.'):never=>{throw new Error(message);};
 if(bytes.byteLength>MAX_VRM_BYTES)fail('El VRM supera 50 MiB. Reduce el tamaño de la exportación desde VRoid Studio.');
 if(bytes.byteLength<28)fail();
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(view.getUint32(0,true)!==0x46546c67||view.getUint32(4,true)!==2||view.getUint32(8,true)!==bytes.byteLength)fail();
 const size=view.getUint32(12,true),binAt=20+size;
 if(size>MAX_VRM_JSON_BYTES||size%4||view.getUint32(16,true)!==0x4e4f534a||binAt+8>bytes.length||view.getUint32(binAt+4,true)!==0x004e4942||binAt+8+view.getUint32(binAt,true)!==bytes.length)fail();
 let doc:any;try{doc=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(20,binAt)));}catch{fail();}
 const v1=doc?.extensions?.VRMC_vrm,v0=doc?.extensions?.VRM;
 if(doc?.asset?.version!=='2.0'||Boolean(v1)===Boolean(v0)||v1&&v1.specVersion!=='1.0'||v0&&v0.specVersion!=='0.0')fail();
 const meta=(v1??v0).meta,title=text(v1?meta?.name:meta?.title),authors=v1?(Array.isArray(meta?.authors)?meta.authors.slice(0,8).map((a:unknown)=>text(a,80)).filter(Boolean):[]):[text(meta?.author,80)].filter(Boolean);
 if(!title||!authors.length)fail('El VRM debe incluir nombre y autor. Complétalos al exportar desde VRoid Studio.');
 const permissions:string[]=[];
 const record=(label:string,value:unknown)=>{const display=typeof value==='boolean'?(value?'Sí':'No'):text(value,200);if(display)permissions.push(label+': '+display);};
 if(v1){record('Uso como avatar',meta.avatarPermission);record('Uso comercial',meta.commercialUsage);record('Crédito',meta.creditNotation);record('Redistribución',meta.allowRedistribution);record('Modificación',meta.modification);record('Licencia VRM',meta.licenseUrl);record('Condiciones adicionales',meta.otherLicenseUrl);}
 else{record('Uso como avatar',meta.allowedUserName);record('Uso comercial',meta.commercialUssageName);record('Licencia',meta.licenseName);record('Condiciones adicionales',meta.otherLicenseUrl);record('Otros permisos',meta.otherPermissionUrl);}
 return {version:v1?'1.0':'0.0',title,authors,permissions};
}
export function vroidProvenance(summary:VRoidSummary){return ('VRoid Studio · exportación VRM '+summary.version+' · '+summary.title+' · Autoría declarada: '+summary.authors.join(', ')+'. Origen indicado por el docente; los metadatos no certifican autoría ni permisos.').slice(0,1000);}
