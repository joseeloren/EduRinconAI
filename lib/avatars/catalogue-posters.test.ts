import {it,expect} from 'vitest';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {historicalAvatars,historicalAvatarPoster} from './catalogue';
it('los ocho carteles corresponden a originales intactos, son imágenes diferentes y no aceptan rutas arbitrarias',async()=>{
 const manifest=JSON.parse(fs.readFileSync('public/models/posters/manifest.json','utf8'));
 const hashes=new Set<string>();const sha=(bytes:Buffer)=>createHash('sha256').update(bytes).digest('hex');
 expect(manifest.models.length).toBe(8);
 for(const item of historicalAvatars){
  const record=manifest.models.find((r:any)=>'/models/'+r.source===item.url);
  expect(record.sha256).toBe(sha(fs.readFileSync('public'+item.url)));
  expect('/models/posters/'+record.poster).toBe(historicalAvatarPoster(item.id));
  if(item.id==='legacy-profe'){
   expect(record.pose.source).toBe('M_Standing_Idle_001.glb');
   expect(record.pose.sha256).toBe(sha(fs.readFileSync('public/animations/'+record.pose.source)));
   expect(record.pose.trimStart).toBe(.33);
  }
  const bytes=fs.readFileSync('public'+historicalAvatarPoster(item.id));expect(record.posterSha256).toBe(sha(bytes));hashes.add(sha(bytes));
  const image=sharp(bytes);expect(await image.metadata()).toMatchObject({width:420,height:560,format:'png'});
  const data=await image.ensureAlpha().raw().toBuffer();let visible=0;for(let i=3;i<data.length;i+=4)if(data[i]>16)visible++;
  expect(visible).toBeGreaterThan(500);expect(visible).toBeLessThan(420*560*.9);
 }
 expect(hashes.size).toBe(8);expect(historicalAvatarPoster('/models/uploads/private.glb')).toBeUndefined();
});
