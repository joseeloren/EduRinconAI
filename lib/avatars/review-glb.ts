import {compactAvatar} from './compact';
import {decodeAccessor} from './accessor';
import {validateAvatar} from './validate';
function container(bytes:Buffer){const length=bytes.readUInt32LE(12);return {doc:JSON.parse(bytes.toString('utf8',20,20+length)),bin:bytes.subarray(28+length)};}
/** Verify the existing base-pose candidate, without regenerating it or touching originals.
 * The expected compact copy omits editor extras, unused invalid UVs and GLB animation/morphs.
 * Raster decoding and resource budgets remain enforced by validateAvatar.
 */
export async function reviewGlbCandidate(original:Buffer,candidate:Buffer){
 const validation=await validateAvatar(candidate,'review.glb');if(validation.metadata.format!=='glb')throw Error('Se esperaba GLB sin extensión VRM.');
 const before=container(Buffer.from(compactAvatar(original))),after=container(candidate);
 for(const key of ['scenes','scene','nodes','meshes','skins','materials','textures','samplers','extensionsUsed','extensionsRequired','extensions'])if(JSON.stringify(before.doc[key])!==JSON.stringify(after.doc[key]))throw Error('La estructura o materiales han cambiado: '+key);
 if(before.doc.accessors.length!==after.doc.accessors.length)throw Error('Se ha perdido geometría base.');
 const sizes:Record<number,number>={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4},widths:Record<string,number>={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
 for(let i=0;i<before.doc.accessors.length;i++){
  const a=before.doc.accessors[i],b=after.doc.accessors[i];if(a.type!==b.type||a.componentType!==b.componentType||a.count!==b.count||a.normalized!==b.normalized)throw Error('El tipo del accesor ha cambiado.');
  const old=decodeAccessor(a,before.doc.bufferViews,before.bin,widths[a.type],sizes[a.componentType]),next=decodeAccessor(b,after.doc.bufferViews,after.bin,widths[b.type],sizes[b.componentType]);
  if(!old.equals(next))throw Error('La geometría, índices o matrices de piel han cambiado.');
 }
 return {...validation,comparedAccessors:after.doc.accessors.length};
}
