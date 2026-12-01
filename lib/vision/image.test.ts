import {describe,it,expect,vi} from 'vitest';
import sharp from 'sharp';
import {sanitizeImage,inlineImage,IMAGE_BYTES} from './image';
vi.mock('@/db',()=>({client:{}}));
import {usableOcr} from './ocr';
describe('Validación de imágenes para OCR',()=>{
 it('rechaza SVG, rutas remotas y MIME falsificado',async()=>{
  expect(()=>inlineImage('http://127.0.0.1/private')).toThrow();
  await expect(sanitizeImage(Buffer.from('<svg/>'),'image/png')).rejects.toThrow();
  const jpeg=await sharp({create:{width:30,height:30,channels:3,background:'white'}}).jpeg().toBuffer();
  await expect(sanitizeImage(jpeg,'image/png')).rejects.toThrow();
 });
 it('limita bytes y descompresión antes del OCR',async()=>{
  await expect(sanitizeImage(Buffer.alloc(IMAGE_BYTES+1))).rejects.toThrow();
  const wide=await sharp({create:{width:6001,height:1,channels:3,background:'white'}}).png().toBuffer();
  await expect(sanitizeImage(wide)).rejects.toThrow();
  const pixels=await sharp({create:{width:4000,height:4000,channels:3,background:'white'}}).png().toBuffer();
  await expect(sanitizeImage(pixels)).rejects.toThrow();
 });
 it('decodifica realmente, elimina EXIF y conserva huellas distintas',async()=>{
  const jpeg=await sharp({create:{width:80,height:40,channels:3,background:'white'}}).withMetadata({exif:{IFD0:{Artist:'PRIVATE_METADATA'}}}).jpeg().toBuffer();
  const result=await sanitizeImage(jpeg,'image/jpeg');const metadata=await sharp(result.bytes).metadata();
  expect(metadata.format).toBe('png');expect(metadata.exif).toBeUndefined();expect(result.hash).not.toBe(result.originalHash);expect(result.width).toBe(80);
  await expect(sanitizeImage(jpeg.subarray(0,20))).rejects.toThrow();
 });
 it('valida base64 canónico y acepta WebP estático',async()=>{
  const webp=await sharp({create:{width:32,height:32,channels:3,background:'white'}}).webp().toBuffer();
  const value=inlineImage('data:image/webp;base64,'+webp.toString('base64'));expect((await sanitizeImage(value.bytes,value.mime)).width).toBe(32);
  expect(()=>inlineImage('data:image/png;base64,@@==')).toThrow();
 });
 it('se abstiene con OCR vacío o de baja confianza',()=>{
  const base={text:'Un texto suficientemente largo',words:[],engine:'synthetic',revision:'v1',confidence:80};expect(usableOcr(base)).toBe(true);expect(usableOcr({...base,confidence:20})).toBe(false);expect(usableOcr({...base,text:''})).toBe(false);
 });
});
