/** Synthetic CC0 triangle and VRM rig; no downloaded assets or personal imagery. */
/** Pad a valid synthetic binary without increasing its geometry cost; test file-size boundaries. */
export function sizedAvatarFixture(bytes,size){
 if(size%4||size<bytes.length)throw Error('Tamaño sintético no válido');
 const jsonSize=bytes.readUInt32LE(12),doc=JSON.parse(bytes.toString('utf8',20,20+jsonSize)),oldBin=bytes.subarray(28+jsonSize);
 let json;for(let i=0;i<8;i++){const raw=Buffer.from(JSON.stringify(doc));json=Buffer.concat([raw,Buffer.alloc((4-raw.length%4)%4,32)]);const next=size-28-json.length;if(doc.buffers[0].byteLength===next)break;doc.buffers[0].byteLength=next;}
 const binLength=size-28-json.length;if(binLength<oldBin.length||doc.buffers[0].byteLength!==binLength)throw Error('No converge el tamaño sintético');
 const result=Buffer.alloc(size);result.write('glTF');result.writeUInt32LE(2,4);result.writeUInt32LE(size,8);result.writeUInt32LE(json.length,12);result.writeUInt32LE(0x4e4f534a,16);json.copy(result,20);result.writeUInt32LE(binLength,20+json.length);result.writeUInt32LE(0x004e4942,24+json.length);oldBin.copy(result,28+json.length);return result;
}
/** @param {(doc:any)=>void} change @param {Buffer|undefined} [image] */
export function avatarFixture(change=()=>{},image){
 const positions=Buffer.alloc(36);[0,0,0,1,0,0,0,1,0].forEach((n,i)=>positions.writeFloatLE(n,i*4));
 const binary=Buffer.concat([positions,image??Buffer.alloc(0),Buffer.alloc((4-(image?.length??0)%4)%4)]);
 const doc={asset:{version:'2.0',generator:'MentorIA-FP synthetic CC0 fixture'},buffers:[{byteLength:binary.length}],bufferViews:[{buffer:0,byteOffset:0,byteLength:36}],accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[0,0,0],max:[1,1,0]}],meshes:[{primitives:[{attributes:{POSITION:0}}]}],nodes:[{mesh:0}],scenes:[{nodes:[0]}],scene:0};
 if(image){doc.bufferViews.push({buffer:0,byteOffset:36,byteLength:image.length});doc.images=[{mimeType:'image/png',bufferView:1}];}
 change(doc);
 const raw=Buffer.from(JSON.stringify(doc)),json=Buffer.concat([raw,Buffer.alloc((4-raw.length%4)%4,32)]),head=Buffer.alloc(20),binHead=Buffer.alloc(8);
 head.write('glTF');head.writeUInt32LE(2,4);head.writeUInt32LE(28+json.length+binary.length,8);head.writeUInt32LE(json.length,12);head.writeUInt32LE(0x4e4f534a,16);binHead.writeUInt32LE(binary.length);binHead.writeUInt32LE(0x004e4942,4);return Buffer.concat([head,json,binHead,binary]);
}
export function vrmFixture(version='1.0'){return avatarFixture(doc=>{
 const names=['hips','spine','head','leftUpperLeg','leftLowerLeg','leftFoot','rightUpperLeg','rightLowerLeg','rightFoot','leftUpperArm','leftLowerArm','leftHand','rightUpperArm','rightLowerArm','rightHand'];
 doc.nodes.push(...names.map(name=>({name})));doc.nodes[1].children=[2,4,7];doc.nodes[2].children=[3,10,13];for(const n of [4,5,7,8,10,11,13,14])doc.nodes[n].children=[n+1];doc.scenes[0].nodes.push(1);
 doc.extensionsUsed=['VRMC_vrm'];doc.extensions={VRMC_vrm:{specVersion:'1.0',meta:{name:'Synthetic CC0 rig',version:'1',authors:['MentorIA-FP tests'],licenseUrl:'https://vrm.dev/licenses/1.0/',otherLicenseUrl:'https://creativecommons.org/publicdomain/zero/1.0/',avatarPermission:'everyone',allowExcessivelyViolentUsage:false,allowExcessivelySexualUsage:false,commercialUsage:'personalNonProfit',allowPoliticalOrReligiousUsage:false,allowAntisocialOrHateUsage:false,creditNotation:'unnecessary',allowRedistribution:true,modification:'allowModificationRedistribution'},humanoid:{humanBones:Object.fromEntries(names.map((name,i)=>[name,{node:i+1}]))}}};
 if(version==='0.0'){doc.extensionsUsed=['VRM'];doc.extensions={VRM:{specVersion:'0.0',exporterVersion:'synthetic',meta:{title:'Synthetic CC0 rig',author:'MentorIA-FP tests',version:'1',licenseName:'CC0',allowedUserName:'Everyone',commercialUssageName:'Allow',violentUssageName:'Disallow',sexualUssageName:'Disallow'},humanoid:{humanBones:names.map((bone,i)=>({bone,node:i+1,useDefaultValues:true}))},blendShapeMaster:{blendShapeGroups:[]},secondaryAnimation:{boneGroups:[],colliderGroups:[]},materialProperties:[]}};}
 });}
export function expandedVrmFixture(image){
 const bytes=vrmFixture(),source=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
 return avatarFixture(doc=>{doc.nodes=source.nodes;doc.scenes=source.scenes;doc.extensions=source.extensions;doc.extensionsUsed=source.extensionsUsed;doc.images=Array.from({length:19},()=>({bufferView:1,mimeType:'image/png'}));doc.textures=Array.from({length:18},(_,i)=>({source:i}));doc.extensions.VRMC_springBone={specVersion:'1.0',springs:Array.from({length:22},()=>({joints:[{node:3}]})),colliders:[],colliderGroups:[]};},image);
}
