import {it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import {sizedAvatarFixture,vrmFixture,avatarFixture} from '@/scripts/avatars/fixtures.mjs';
import {validateAvatar} from './validate';
import {inspectVRoid} from './vroid-import';
import {MAX_VRM_BYTES,MAX_GLB_BYTES} from './limits';
it('acepta VRM de exactamente 50 MiB conservando su huella y rechaza superar el máximo',async()=>{
 const bytes=sizedAvatarFixture(vrmFixture(),MAX_VRM_BYTES),hash=createHash('sha256').update(bytes).digest('hex');
 expect(inspectVRoid(bytes).version).toBe('1.0');const result=await validateAvatar(bytes,'large.vrm');expect(result.sha256).toBe(hash);expect(result.metadata).toMatchObject({format:'vrm',triangles:1});
 await expect(validateAvatar(Buffer.alloc(MAX_VRM_BYTES+1),'over.vrm')).rejects.toMatchObject({status:413});expect(()=>inspectVRoid(Buffer.alloc(MAX_VRM_BYTES+1))).toThrow('50 MiB');
});
it('mantiene 10 MiB para GLB, incluso renombrándolo como VRM',async()=>{
 const bytes=sizedAvatarFixture(avatarFixture(),MAX_GLB_BYTES+4);
 for(const name of ['large.glb','renamed.vrm'])await expect(validateAvatar(bytes,name)).rejects.toMatchObject({status:413});
 expect((await validateAvatar(sizedAvatarFixture(avatarFixture(),MAX_GLB_BYTES),'boundary.glb')).metadata.format).toBe('glb');
});
it('ampliar bytes no admite recursos externos ni física por encima del presupuesto',async()=>{
 const external=sizedAvatarFixture(avatarFixture((d:any)=>{d.extensions={VRMC_vrm:{}};d.buffers[0].uri='https://invalid.example/model';}),12*1024*1024);
 await expect(validateAvatar(external,'external.vrm')).rejects.toThrow('externos');
 const excessive=sizedAvatarFixture(avatarFixture((d:any)=>{d.extensions={VRMC_vrm:{},VRMC_springBone:{springs:Array.from({length:65},()=>({joints:[]}))}};}),12*1024*1024);
 await expect(validateAvatar(excessive,'physics.vrm')).rejects.toThrow('física');
});
