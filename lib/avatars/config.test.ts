import {it,expect} from 'vitest';
import {defaultPresentation,avatarPresentationSchema} from './config';
import {historicalAvatars,historicalAvatar} from './catalogue';
import {readFileSync} from 'node:fs';
it('el catálogo antiguo usa solo ocho GLB locales existentes, con identificadores fijos',()=>{
 expect(historicalAvatars).toHaveLength(8);
 expect(new Set(historicalAvatars.map(a=>a.id)).size).toBe(8);
 for(const item of historicalAvatars){
  const bytes=readFileSync('public'+item.url);expect(bytes.toString('ascii',0,4)).toBe('glTF');
  const document=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
  expect([...(document.buffers??[]),...(document.images??[])].filter(resource=>resource.uri&&!resource.uri.startsWith('data:'))).toHaveLength(0);
  expect(document.extensionsRequired??[]).toEqual([]);
  const config={...defaultPresentation,model:item.id,expression:'neutral',gesture:'none'};
  expect(avatarPresentationSchema.parse(JSON.parse(JSON.stringify(config)))).toEqual(config);
  expect(historicalAvatar(item.id)?.url).toBe(item.url);
 }
 for(const model of ['legacy-unknown','/models/profe.glb','https://evil.invalid/avatar.glb','legacy-../../uploads/private']){
  expect(historicalAvatar(model)).toBeUndefined();
  expect(avatarPresentationSchema.safeParse({...defaultPresentation,model}).success).toBe(false);
 }
 expect(avatarPresentationSchema.safeParse({...defaultPresentation,model:'legacy-profe',expression:'neutral',assetId:'00000000-0000-4000-8000-000000000000'}).success).toBe(false);
});
it('dos configuraciones distintas sobreviven a serialización sin compartir valores',()=>{
 const a=avatarPresentationSchema.parse({...defaultPresentation,color:'green',voiceSource:'piper'}),b=avatarPresentationSchema.parse({...defaultPresentation,model:'robot',background:'dark',mode:'static',voiceRate:1.25});
 expect(avatarPresentationSchema.parse(JSON.parse(JSON.stringify(a)))).toEqual(a);expect(b).not.toEqual(a);expect(defaultPresentation.color).toBe('blue');
});
it('valida referencias, campos soportados y velocidad',()=>{for(const patch of [{model:'asset',assetId:null},{model:'mentor',assetId:'00000000-0000-4000-8000-000000000000'},{voiceSource:'cloud'},{voiceRate:10},{hair:'arbitrary'},{background:'url(https://evil.invalid)'}])expect(avatarPresentationSchema.safeParse({...defaultPresentation,...patch}).success).toBe(false);});
it('conserva presentaciones anteriores y serializa solo opciones geométricas permitidas',()=>{
 const {geometricHair,geometricOutfit,geometricAccessory,...old}=defaultPresentation;
 expect(avatarPresentationSchema.parse(old)).toMatchObject({geometricHair:'none',geometricOutfit:'shirt',geometricAccessory:'none'});
 const configured={...defaultPresentation,geometricHair:'curly',geometricOutfit:'hoodie',geometricAccessory:'headphones'};
 expect(avatarPresentationSchema.parse(JSON.parse(JSON.stringify(configured)))).toEqual(configured);
 for(const patch of [{geometricHair:'../../model'},{geometricOutfit:'url(x)'},{geometricAccessory:'external'}])expect(avatarPresentationSchema.safeParse({...defaultPresentation,...patch}).success).toBe(false);
});
