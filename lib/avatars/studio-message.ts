import {compactAvatar} from './compact';
import {avatarFilenameLimit} from './limits';
/** Only the open, same-origin editor can hand binary exports to its parent. */
export function studioExport(event:MessageEvent,source:Window|null,origin:string):File|null{
 if(!source||event.source!==source||event.origin!==origin||event.data?.type!=='AVATAR_DOWNLOADED')return null;
 const {buffer,filename}=event.data;
 if(!(buffer instanceof ArrayBuffer)||buffer.byteLength===0||buffer.byteLength>100*1024*1024||typeof filename!=='string'||!/^[-\w .]{1,150}\.(glb|vrm)$/i.test(filename))return null;
 try{const compact=compactAvatar(new Uint8Array(buffer));if(compact.length>avatarFilenameLimit(filename))return null;return new File([new Uint8Array(compact)],filename,{type:'application/octet-stream'});}catch{return null;}
}
