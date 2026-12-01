// @vitest-environment jsdom
import {it,expect,vi,afterEach} from 'vitest';
import {preparePhoto} from './client-image';
afterEach(()=>vi.restoreAllMocks());
it('adapta una foto de móvil de más de 12 MP antes de enviarla y libera el bitmap',async()=>{
 const close=vi.fn(),draw=vi.fn();vi.stubGlobal('createImageBitmap',vi.fn().mockResolvedValue({width:4032,height:3024,close}));
 vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({fillRect:vi.fn(),drawImage:draw} as any);
 vi.spyOn(HTMLCanvasElement.prototype,'toBlob').mockImplementation(function(this:HTMLCanvasElement,cb){expect(this.width).toBe(2400);expect(this.height).toBe(1800);cb(new Blob(['jpeg'],{type:'image/jpeg'}));});
 const r=await preparePhoto(new File(['photo'],'movil.png',{type:'image/png'}));expect(r.url).toMatch(/^data:image\/jpeg;base64,/);expect(r.name).toBe('movil.jpg');expect(close).toHaveBeenCalledOnce();expect(draw).toHaveBeenCalledOnce();
});
it('conserva imágenes pequeñas e infiere un MIME ausente por su extensión',async()=>{
 const close=vi.fn();vi.stubGlobal('createImageBitmap',vi.fn().mockResolvedValue({width:500,height:400,close}));
 const r=await preparePhoto(new File(['original'],'foto.JPG'));expect(r.contentType).toBe('image/jpeg');expect(r.url).toMatch(/^data:image\/jpeg;base64,/);expect(atob(r.url.split(',')[1])).toBe('original');expect(close).toHaveBeenCalledOnce();
});
it('rechaza formatos no soportados, exceso de tamaño y archivos ilegibles sin quedarse esperando',async()=>{
 await expect(preparePhoto(new File(['x'],'foto.heic',{type:'image/heic'}))).rejects.toThrow('PNG');
 await expect(preparePhoto(new File([new Uint8Array(21*1024*1024)],'foto.jpg',{type:'image/jpeg'}))).rejects.toThrow('20 MB');
 vi.stubGlobal('createImageBitmap',vi.fn().mockRejectedValue(Error('decode')));await expect(preparePhoto(new File(['bad'],'foto.png',{type:'image/png'}))).rejects.toThrow('abrir');
});
it('captura errores de lectura del archivo y libera recursos',async()=>{
 const close=vi.fn();vi.stubGlobal('createImageBitmap',vi.fn().mockResolvedValue({width:20,height:20,close}));
 vi.spyOn(FileReader.prototype,'readAsDataURL').mockImplementation(function(this:FileReader){this.dispatchEvent(new Event('error'));});
 await expect(preparePhoto(new File(['photo'],'foto.png',{type:'image/png'}))).rejects.toThrow('leer');expect(close).toHaveBeenCalledOnce();
});
