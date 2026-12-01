import {Euler,Object3D,Quaternion} from 'three';

const roles=['spine','head','leftUpperArm','rightUpperArm','leftLowerArm','rightLowerArm'] as const;
type Role=typeof roles[number];
type Humanoid={getNormalizedBoneNode:(name:Role)=>Object3D|null};
const aliases:Record<Role,string[]>={
 spine:['spine','spine01','abdomen'],head:['head'],
 leftUpperArm:['leftarm','upperarml'],rightUpperArm:['rightarm','upperarmr'],
 leftLowerArm:['leftforearm','lowerarml'],rightLowerArm:['rightforearm','lowerarmr'],
};
const normalized=(name:string)=>name.toLowerCase().replace(/^mixamorig[:_]?/,'').replace(/[^a-z0-9]/g,'');

export function speechBlend(previous:number,speaking:boolean,delta:number,enabled:boolean){
 if(!enabled)return 0;
 const from=Number.isFinite(previous)?Math.max(0,Math.min(1,previous)):0;
 const dt=Number.isFinite(delta)?Math.max(0,Math.min(.1,delta)):0;
 return from+((speaking?1:0)-from)*(1-Math.exp(-dt*6));
}

// Conservative additive rotations in each joint's own rest frame (radians).
export function bodyPose(time:number,weight:number):Record<Role,[number,number,number]>{
 const t=Number.isFinite(time)?Math.max(0,time):0,w=Number.isFinite(weight)?Math.max(0,Math.min(1,weight)):0;
 const breath=Math.sin(t*1.6),beat=Math.sin(t*2.2)*Math.sin(t*.7);
 return {
  spine:[breath*.012+w*beat*.025,Math.sin(t*.55)*(.012+w*.025),Math.sin(t*.7)*.012],
  head:[Math.sin(t*.9)*.014+w*Math.sin(t*2.2)*.055,Math.sin(t*.6)*(.02+w*.035),Math.sin(t*.5)*.012],
  leftUpperArm:[breath*.012+w*(.035+beat*.07),0,Math.sin(t*.8)*.015+w*(.04+Math.sin(t*1.4)*.055)],
  rightUpperArm:[breath*.012+w*(.035+Math.sin(t*1.7+.9)*.07),0,-Math.sin(t*.8)*.015-w*(.04+Math.sin(t*1.1+.7)*.055)],
  leftLowerArm:[Math.sin(t*.8)*.01+w*(.055+Math.sin(t*1.4+.4)*.085),0,0],
  rightLowerArm:[Math.sin(t*.8+.2)*.01+w*(.055+Math.sin(t*1.1+1)*.085),0,0],
 };
}

export function createBodyMotion(scene:Object3D,humanoid?:Humanoid){
 const nodes=new Map<string,Object3D[]>();
 scene.traverse(node=>{if(!(node as any).isBone)return;const name=normalized(node.name);nodes.set(name,[...(nodes.get(name)??[]),node]);});
 const joints=roles.flatMap(role=>{
  const matches=aliases[role].flatMap(name=>nodes.get(name)??[]);
  const node=humanoid?.getNormalizedBoneNode(role)??(matches.length===1?matches[0]:null);
  return node?[{role,node,rest:node.quaternion.clone()}]:[];
 });
 const delta=new Quaternion(),euler=new Euler();
 return {
  jointCount:joints.length,
  apply(time:number,weight:number,enabled:boolean){
   const pose=enabled?bodyPose(time,weight):null;
   for(const {role,node,rest} of joints){node.quaternion.copy(rest);if(pose){euler.set(...pose[role]);delta.setFromEuler(euler);node.quaternion.multiply(delta);}}
  },
  restore(){for(const {node,rest} of joints)node.quaternion.copy(rest);},
 };
}
