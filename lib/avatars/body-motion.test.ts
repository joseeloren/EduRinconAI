import {afterEach,expect,it,vi} from 'vitest';
import {Bone,Group,Vector3,SkinnedMesh} from 'three';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {bodyPose,createBodyMotion,speechBlend} from './body-motion';

afterEach(()=>vi.unstubAllGlobals());
it('los brazos y torso se mueven en reposo y aumentan su amplitud al hablar sin salir de cotas',()=>{
 expect(bodyPose(1,0).spine).not.toEqual(bodyPose(2,0).spine);
 let rest=0,talk=0;
 for(let t=0;t<30;t+=.1){const a=bodyPose(t,0),b=bodyPose(t,1);rest+=Math.abs(a.leftUpperArm[0]);talk+=Math.abs(b.leftUpperArm[0]);for(const v of Object.values(b).flat())expect(Math.abs(v)).toBeLessThan(.16);}
 expect(talk).toBeGreaterThan(rest*3);
 for(const value of Object.values(bodyPose(NaN,Infinity)).flat())expect(Number.isFinite(value)).toBe(true);
});
it('la transición de habla es gradual e independiente de 30 o 60 fps; pausa inmediata',()=>{
 let a=0,b=0;for(let i=0;i<30;i++)a=speechBlend(a,true,1/30,true);for(let i=0;i<60;i++)b=speechBlend(b,true,1/60,true);
 expect(a).toBeCloseTo(b,8);expect(a).toBeGreaterThan(.99);
 const end=speechBlend(a,false,.016,true);expect(end).toBeLessThan(a);expect(end).toBeGreaterThan(.8);
 expect(speechBlend(a,true,.016,false)).toBe(0);
 expect(speechBlend(NaN,true,NaN,true)).toBe(0);
});
it('conserva la pose original sin deriva y restaura todas las articulaciones al pausar',()=>{
 const root=new Group(),arm=new Bone();arm.name='mixamorig:LeftArm';arm.rotation.set(.2,.3,.4);root.add(arm);
 const original=arm.quaternion.clone(),rig=createBodyMotion(root);
 rig.apply(3,1,true);const pose=arm.quaternion.clone();expect(pose.equals(original)).toBe(false);
 for(let i=0;i<1000;i++)rig.apply(3,1,true);
 expect(arm.quaternion.equals(pose)).toBe(true);
 rig.apply(3,1,false);expect(arm.quaternion.equals(original)).toBe(true);
 rig.apply(4,0,true);rig.restore();expect(arm.quaternion.equals(original)).toBe(true);
});
it('sin rig o con nombres ambiguos conserva geometría; VRM usa huesos normalizados',()=>{
 const root=new Group();expect(createBodyMotion(root).jointCount).toBe(0);
 for(let i=0;i<2;i++){const b=new Bone();b.name='Head';root.add(b);}
 expect(createBodyMotion(root).jointCount).toBe(0);
 const head=new Bone(),original=head.quaternion.clone();
 const rig=createBodyMotion(root,{getNormalizedBoneNode:role=>role==='head'?head:null});
 expect(rig.jointCount).toBe(1);rig.apply(2,1,true);expect(head.quaternion.equals(original)).toBe(false);rig.restore();expect(head.quaternion.equals(original)).toBe(true);
});
it('articula el GLB real del Robot Expresivo y restaura sus vértices sin modificar el original',async()=>{
 vi.stubGlobal('self',globalThis);
 vi.stubGlobal('createImageBitmap',async()=>({width:1,height:1,close(){}}));
 const bytes=readFileSync('public/models/RobotExpressive.glb'),copy=Buffer.from(bytes);
 const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 const rig=createBodyMotion(gltf.scene);expect(rig.jointCount).toBe(6);
 const meshes:SkinnedMesh[]=[];gltf.scene.traverse(node=>{if((node as SkinnedMesh).isSkinnedMesh)meshes.push(node as SkinnedMesh);});
 const sample=()=>{gltf.scene.updateMatrixWorld(true);return meshes.flatMap(mesh=>{mesh.skeleton.update();return Array.from({length:Math.min(100,mesh.geometry.attributes.position.count)},(_,i)=>mesh.getVertexPosition(i,new Vector3()).clone());});};
 const before=sample();rig.apply(2,1,true);const during=sample();
 expect(during.some((v,i)=>v.distanceTo(before[i])>1e-4)).toBe(true);
 rig.restore();const after=sample();for(let i=0;i<before.length;i++)expect(after[i].distanceTo(before[i])).toBeLessThan(1e-6);
 expect(readFileSync('public/models/RobotExpressive.glb').equals(copy)).toBe(true);
});
