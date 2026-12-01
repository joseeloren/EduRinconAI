export type AvatarViewPreference='light'|'still'|'animated';
type Storage=Pick<globalThis.Storage,'getItem'|'setItem'|'removeItem'>;
export function avatarViewPreferenceKey(userId?:string,model?:string){
 return userId&&model==='legacy-profe'?'mentoria.avatar-view.v1:'+encodeURIComponent(userId)+':legacy-profe':null;
}
export function readAvatarViewPreference(storage:Storage,key:string):AvatarViewPreference|null{
 try{const raw=storage.getItem(key);if(!raw||raw.length>150)return null;const value=JSON.parse(raw);return value?.revision===1&&['light','still','animated'].includes(value.mode)?value.mode:null;}catch{return null;}
}
export function saveAvatarViewPreference(storage:Storage,key:string,mode:AvatarViewPreference){
 try{storage.setItem(key,JSON.stringify({revision:1,mode}));return true;}catch{return false;}
}
export function forgetAvatarViewPreference(storage:Storage,key:string){try{storage.removeItem(key);}catch{}}
