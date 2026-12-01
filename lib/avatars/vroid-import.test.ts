import {it,expect} from 'vitest';
import {avatarFixture,vrmFixture} from '@/scripts/avatars/fixtures.mjs';
import {inspectVRoid,vroidProvenance} from './vroid-import';
import {validateAvatar} from './validate';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {VRMLoaderPlugin,VRMUtils} from '@pixiv/three-vrm';
import {createBodyMotion} from './body-motion';
for(const version of ['0.0','1.0'])it('inspecciona, valida y reabre VRM '+version+' sin alterar los bytes ni hacer peticiones',async()=>{
 const bytes=vrmFixture(version),original=Buffer.from(bytes),info=inspectVRoid(bytes);
 expect(info).toMatchObject({version,title:'Synthetic CC0 rig',authors:['MentorIA-FP tests']});expect(info.permissions.length).toBeGreaterThan(2);expect(vroidProvenance(info)).toContain('Origen indicado por el docente');
 expect((await validateAvatar(bytes,'vroid.vrm')).metadata.format).toBe('vrm');const loader=new GLTFLoader();loader.register(p=>new VRMLoaderPlugin(p));const gltf=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length) as ArrayBuffer,'');const vrm=gltf.userData.vrm;expect(vrm.humanoid.getRawBoneNode('head')).toBeTruthy();VRMUtils.rotateVRM0(vrm);const motion=createBodyMotion(vrm.scene,vrm.humanoid);expect(motion.jointCount).toBeGreaterThan(0);motion.apply(2,1,true);vrm.update(.016);motion.restore();expect(bytes.equals(original)).toBe(true);
});
it('rechaza GLB renombrado, contenedores truncados y tamaños excesivos antes de leer geometría',()=>{
 for(const bytes of [avatarFixture(),Buffer.from('fake'),vrmFixture().subarray(0,35),Buffer.alloc(50*1024*1024+1)])expect(()=>inspectVRoid(bytes)).toThrow();
 const bad=Buffer.from(vrmFixture());bad.writeUInt32LE(4194308,12);expect(()=>inspectVRoid(bad)).toThrow();
});
it('rechaza versión ambigua o incompleta y no interpreta metadatos como permisos concedidos',()=>{
 for(const meta of [{}, {name:'Avatar',authors:[{}]}])expect(()=>inspectVRoid(avatarFixture((d:any)=>{d.extensions={VRMC_vrm:{specVersion:'1.0',meta}};}))).toThrow();
 expect(()=>inspectVRoid(avatarFixture((d:any)=>{d.extensions={VRMC_vrm:{specVersion:'9.0'}};}))).toThrow();
 const bytes=avatarFixture((d:any)=>{d.extensions={VRMC_vrm:{specVersion:'1.0',meta:{name:'Avatar\n prueba',authors:['A'.repeat(1000)],avatarPermission:'onlyAuthor',allowRedistribution:false,otherLicenseUrl:'javascript:alert(1)'}}};});
 const info=inspectVRoid(bytes);expect(info.title).toBe('Avatar  prueba');expect(info.authors[0]).toHaveLength(80);expect(info.permissions).toContain('Redistribución: No');expect(info.permissions).toContain('Uso como avatar: onlyAuthor');expect(vroidProvenance(info)).not.toContain('CC0');
});
