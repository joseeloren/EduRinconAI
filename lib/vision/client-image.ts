// Browser preparation only. The server still validates signatures, dimensions and permissions.
export async function preparePhoto(file:File){
 const type=file.type||({'png':'image/png','jpg':'image/jpeg','jpeg':'image/jpeg','webp':'image/webp'} as Record<string,string>)[file.name.split('.').at(-1)?.toLowerCase()??''];
 if(!['image/png','image/jpeg','image/webp'].includes(type))throw Error('Usa una foto PNG, JPEG o WebP.');
 if(!file.size||file.size>20*1024*1024)throw Error('La foto debe ocupar como máximo 20 MB.');
 let bitmap:ImageBitmap;
 try{bitmap=await createImageBitmap(file);}catch{throw Error('No se pudo abrir la foto. Prueba a exportarla como JPEG o PNG.');}
 try{
  if(!bitmap.width||!bitmap.height||bitmap.width*bitmap.height>60_000_000)throw Error('La foto tiene demasiada resolución. Exporta una copia más pequeña.');
  if(bitmap.width<=2400&&bitmap.height<=2400&&file.size<=5*1024*1024)return await photoData(file,type);
  const ratio=Math.min(1,2400/bitmap.width,2400/bitmap.height),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
  const context=canvas.getContext('2d');if(!context)throw Error('No se pudo preparar la foto.');
  context.fillStyle='#ffffff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('No se pudo preparar la foto.')),'image/jpeg',.88));
  if(blob.size>5*1024*1024)throw Error('La foto sigue siendo demasiado grande. Exporta una copia más pequeña.');
  return await photoData(blob,'image/jpeg',file.name.replace(/\.[^.]+$/,'')+'.jpg');
 }finally{bitmap.close();}
}
function photoData(blob:Blob,type:string,name=(blob as File).name){return new Promise<{name:string;contentType:string;url:string}>((resolve,reject)=>{
 const reader=new FileReader();reader.onerror=()=>reject(Error('No se pudo leer la foto. Vuelve a seleccionarla.'));reader.onabort=()=>reject(Error('Se canceló la lectura de la foto.'));
 reader.onload=()=>typeof reader.result==='string'?resolve({name,contentType:type,url:reader.result}):reject(Error('No se pudo leer la foto.'));reader.readAsDataURL(blob.type===type?blob:new Blob([blob],{type}));
});}
