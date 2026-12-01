import {expect,it} from 'vitest';
import {avatarViewPreferenceKey,readAvatarViewPreference,saveAvatarViewPreference} from './view-preference';
it('separa usuarios y restringe la preferencia al Profesor Base',()=>{
 expect(avatarViewPreferenceKey('a','legacy-profe')).not.toBe(avatarViewPreferenceKey('b','legacy-profe'));
 expect(avatarViewPreferenceKey(undefined,'legacy-profe')).toBeNull();
 expect(avatarViewPreferenceKey('a','robot')).toBeNull();
});
it('solo lee revisiones y modos conocidos; tolera almacenamiento bloqueado o corrupto',()=>{
 for(const value of ['null','{}','bad',JSON.stringify({revision:2,mode:'animated'}),JSON.stringify({revision:1,mode:'arbitrary'}),'x'.repeat(200)])expect(readAvatarViewPreference({getItem:()=>value,setItem(){},removeItem(){}},'test')).toBeNull();
 const blocked={getItem(){throw Error();},setItem(){throw Error();},removeItem(){}};
 expect(readAvatarViewPreference(blocked,'test')).toBeNull();expect(saveAvatarViewPreference(blocked,'test','animated')).toBe(false);
});
