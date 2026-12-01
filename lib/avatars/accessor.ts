/** Decode only the bounded scalar/vector/MAT4 subset accepted by validateAvatar.
 * Sparse indices replace elements of the base (or zero base), never add deltas.
 * Allocation is charged to the caller's 64 MiB expanded geometry budget first.
 */
export function decodeAccessor(a:any,views:any[],bin:Buffer,width:number,size:number){
 const reject=()=>{throw Error('Accesor no válido.');};
 const integer=(v:any,min:number,max:number)=>Number.isInteger(v)&&v>=min&&v<=max;
 const element=width*size;
 const span=(id:any,offset:any,count:number,stride:number,bytes:number,sparse=false)=>{
  if(!integer(id,0,views.length-1))return reject();const view=views[id];
  if(sparse&&(view.byteStride!==undefined||view.target!==undefined))reject();
  if(!integer(offset,0,view.byteLength)||offset%bytes||((view.byteOffset??0)+offset)%bytes||offset+(count-1)*stride+bytes>view.byteLength)reject();
  return (view.byteOffset??0)+offset;
 };
 const result=Buffer.alloc(a.count*element);
 if(a.bufferView!==undefined){
  const view=views[a.bufferView];if(!integer(a.bufferView,0,views.length-1)||!view)reject();const stride=view.byteStride??element;
  if(!integer(stride,element,Math.max(element,252))||stride%size)reject();
  // Alignment is by component size, not by vector size.
  const offset=a.byteOffset??0;if(!integer(offset,0,view.byteLength)||offset%size||((view.byteOffset??0)+offset)%size||offset+(a.count-1)*stride+element>view.byteLength)reject();
  for(let i=0;i<a.count;i++){const at=(view.byteOffset??0)+offset+i*stride;bin.copy(result,i*element,at,at+element);}
 }else if(!a.sparse||(a.byteOffset??0)!==0)reject();
 if(a.sparse){
  const s=a.sparse;if(!integer(s.count,1,a.count)||!s.indices||!s.values)reject();
  const indexSize=({5121:1,5123:2,5125:4} as Record<number,number>)[s.indices.componentType];if(!Number.isInteger(s.indices.componentType)||!indexSize)reject();
  const indices=span(s.indices.bufferView,s.indices.byteOffset??0,s.count,indexSize,indexSize,true);
  const valuesView=views[s.values.bufferView],vo=s.values.byteOffset??0;
  if(!integer(s.values.bufferView,0,views.length-1)||!valuesView||valuesView.byteStride!==undefined||valuesView.target!==undefined||!integer(vo,0,valuesView.byteLength)||vo%size||((valuesView.byteOffset??0)+vo)%size||vo+s.count*element>valuesView.byteLength)reject();
  const values=(valuesView.byteOffset??0)+vo;let previous=-1;
  for(let i=0;i<s.count;i++){
   const at=indices+i*indexSize,index=indexSize===1?bin.readUInt8(at):indexSize===2?bin.readUInt16LE(at):bin.readUInt32LE(at);
   if(index<=previous||index>=a.count)reject();previous=index;
   bin.copy(result,index*element,values+i*element,values+(i+1)*element);
  }
 }
 return result;
}
