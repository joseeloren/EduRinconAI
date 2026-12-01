import {createHash} from 'node:crypto';
import {validateAvatar} from './validate';
import {decodeAccessor} from './accessor';
export type WardrobeRecipe={sourceSha256:string;detachedComponents:number;detachedTriangles:number;shoulderComponents:number;shoulderVertices:number;shoulderDrop:number;coatVertices?:number};
/** Explicit offline edit of reviewed static copies. Never infer an outfit on upload.
 * Connectivity welds coincident seams for classification only, not the geometry.
 * Earlier BIN bytes, UVs, normals, skin, textures and materials stay intact.
 */
export async function repairWardrobe(input:Buffer,recipe:WardrobeRecipe){
 if(createHash('sha256').update(input).digest('hex')!==recipe.sourceSha256)throw Error('Huella de partida distinta.');
 await validateAvatar(input,'wardrobe.glb');const size=input.readUInt32LE(12),doc=JSON.parse(input.toString('utf8',20,20+size)),bin=input.subarray(28+size);
 if(doc.extensions?.VRM||doc.extensions?.VRMC_vrm||doc.animations?.length||doc.meshes.length!==1||doc.meshes[0].primitives.length!==1||doc.meshes[0].primitives[0].targets?.length)throw Error('Se requiere una única malla GLB estática revisada.');
 const primitive=doc.meshes[0].primitives[0],pa=doc.accessors[primitive.attributes.POSITION],ia=doc.accessors[primitive.indices];
 if(pa.componentType!==5126||pa.type!=='VEC3'||ia.type!=='SCALAR'||![5123,5125].includes(ia.componentType)||(primitive.mode??4)!==4||ia.count%3)throw Error('Geometría no compatible.');
 const positions=decodeAccessor(pa,doc.bufferViews,bin,3,4),width=ia.componentType===5123?2:4,indices=decodeAccessor(ia,doc.bufferViews,bin,1,width),at=(i:number)=>width===2?indices.readUInt16LE(i*2):indices.readUInt32LE(i*4),p=(i:number,k:number)=>positions.readFloatLE(i*12+k*4);
 const parent=Array.from({length:pa.count},(_,i)=>i),find=(i:number):number=>parent[i]===i?i:(parent[i]=find(parent[i])),join=(a:number,b:number)=>{parent[find(a)]=find(b);},weld=new Map<string,number>();
 for(let i=0;i<pa.count;i++){const key=[0,1,2].map(k=>Math.round(p(i,k)*1e5)).join(',');const previous=weld.get(key);if(previous!==undefined)join(i,previous);else weld.set(key,i);}
 for(let i=0;i<ia.count;i+=3){join(at(i),at(i+1));join(at(i),at(i+2));}
 const components=new Map<number,{vertices:number[];triangles:number;min:number[];max:number[]}>();
 for(let i=0;i<pa.count;i++){const root=find(i);if(!components.has(root))components.set(root,{vertices:[],triangles:0,min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]});const c=components.get(root)!;c.vertices.push(i);for(let k=0;k<3;k++){c.min[k]=Math.min(c.min[k],p(i,k));c.max[k]=Math.max(c.max[k],p(i,k));}}
 for(let i=0;i<ia.count;i+=3)components.get(find(at(i)))!.triangles++;
 const detached=new Set<number>(),shoulders=new Set<number>();let detachedTriangles=0,shoulderVertices=0;
 for(const [id,c] of components){
  if(c.min[0]>1.1||c.max[1]<-.05){detached.add(id);detachedTriangles+=c.triangles;}
  else if(Math.min(Math.abs(c.min[0]),Math.abs(c.max[0]))>.19&&Math.max(Math.abs(c.min[0]),Math.abs(c.max[0]))<.57&&c.min[1]>1.77&&c.max[1]<2.04){shoulders.add(id);shoulderVertices+=c.vertices.length;}
 }
 if(detached.size!==recipe.detachedComponents||detachedTriangles!==recipe.detachedTriangles||shoulders.size!==recipe.shoulderComponents||shoulderVertices!==recipe.shoulderVertices||!Number.isFinite(recipe.shoulderDrop)||recipe.shoulderDrop<0||recipe.shoulderDrop>.15)throw Error('La topología no coincide con la revisión explícita.');
 const coat=[...components.values()].filter(c=>c.triangles===5372&&c.min[1]>.2&&c.max[1]>2&&c.vertices.length===3126);
 if((recipe.coatVertices??0)!==(recipe.coatVertices?coat.reduce((n,c)=>n+c.vertices.length,0):0))throw Error('El abrigo no coincide con la revisión.');
 for(const id of shoulders)for(const i of components.get(id)!.vertices)positions.writeFloatLE(p(i,1)-recipe.shoulderDrop,i*12+4);
 // Ease the lower coat away from the boots, fading to zero above the hem.
 if(recipe.coatVertices)for(const c of coat)for(const i of c.vertices){const fade=Math.max(0,Math.min(1,(.55-p(i,1))/.2));positions.writeFloatLE(p(i,2)+(p(i,2)>=.01?1:-1)*.045*fade,i*12+8);}
 const kept:number[]=[];for(let i=0;i<ia.count;i+=3)if(!detached.has(find(at(i))))kept.push(at(i),at(i+1),at(i+2));
 if(!kept.length)throw Error('No se puede vaciar la malla.');const nextIndices=Buffer.alloc(kept.length*4);kept.forEach((n,i)=>nextIndices.writeUInt32LE(n,i*4));
 const parts:Buffer[]=[bin];let offset=bin.length;const append=(data:Buffer,accessor:any)=>{doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:data.length});doc.accessors.push({...accessor,bufferView:doc.bufferViews.length-1});parts.push(data);offset+=data.length;return doc.accessors.length-1;};
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(let i=0;i<pa.count;i++)for(let k=0;k<3;k++){min[k]=Math.min(min[k],p(i,k));max[k]=Math.max(max[k],p(i,k));}
 primitive.attributes.POSITION=append(positions,{componentType:5126,type:'VEC3',count:pa.count,min,max});primitive.indices=append(nextIndices,{componentType:5125,type:'SCALAR',count:kept.length});doc.buffers[0].byteLength=offset;
 const raw=Buffer.from(JSON.stringify(doc)),json=Buffer.concat([raw,Buffer.alloc((4-raw.length%4)%4,32)]),header=Buffer.alloc(20),chunk=Buffer.alloc(8);header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+json.length+offset,8);header.writeUInt32LE(json.length,12);header.writeUInt32LE(0x4e4f534a,16);chunk.writeUInt32LE(offset);chunk.writeUInt32LE(0x004e4942,4);const candidate=Buffer.concat([header,json,chunk,...parts]);
 return {candidate,...await validateAvatar(candidate,'wardrobe.glb'),report:{detachedComponents:detached.size,detachedTriangles,shoulderComponents:shoulders.size,shoulderVertices,shoulderDrop:recipe.shoulderDrop,coatVertices:recipe.coatVertices??0,remainingTriangles:kept.length/3,sourceSha256:recipe.sourceSha256}};
}
