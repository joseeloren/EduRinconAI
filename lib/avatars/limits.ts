export const MAX_GLB_BYTES=10*1024*1024;
export const MAX_VRM_BYTES=50*1024*1024;
// Multipart headers and bounded text fields in addition to a single avatar file.
export const MAX_AVATAR_UPLOAD_BYTES=MAX_VRM_BYTES+65536;
export const avatarFilenameLimit=(name:string)=>/\.vrm$/i.test(name)?MAX_VRM_BYTES:MAX_GLB_BYTES;
export const MAX_VRM_JSON_BYTES=4*1024*1024;
const standard={jsonBytes:1048576,keys:100000,depth:32,nodes:512,meshes:64,materials:32,textures:16,images:16,skins:8,animations:4,accessors:2048,bufferViews:2048,accessorCount:300000,decodedBytes:64*1024*1024,primitives:32,targets:64,triangles:100000,morphVertices:3000000,draws:128,joints:128,channels:256,dimension:2048,pixels:16*1024*1024,springs:8,colliders:16,colliderGroups:16,springJoints:64,constraints:32};
const expandedVrm={...standard,jsonBytes:MAX_VRM_JSON_BYTES,keys:250000,depth:48,nodes:1024,meshes:128,materials:64,textures:64,images:64,skins:16,animations:8,accessors:4096,bufferViews:4096,accessorCount:1000000,decodedBytes:192*1024*1024,primitives:64,targets:128,triangles:300000,morphVertices:8000000,draws:256,joints:256,channels:512,dimension:4096,pixels:64*1024*1024,springs:64,colliders:64,colliderGroups:64,springJoints:256,constraints:128};
export const avatarBudgets=(vrm:boolean)=>vrm?expandedVrm:standard;
