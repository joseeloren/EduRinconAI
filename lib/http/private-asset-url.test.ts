import {it,expect} from 'vitest';
import {privateAssetUrl} from './private-asset-url';
it('conserva el origen interno sin depender del origen público de Auth.js',()=>{
 expect(privateAssetUrl('http://localhost:3301/character-studio/index.html')?.href).toBe('http://localhost:3301/api/character-studio/index.html');
 expect(privateAssetUrl('http://127.0.0.1:40123/character-studio/style.css')?.origin).toBe('http://127.0.0.1:40123');
});
it('usa HTTP solo para el listener local tras un proxy HTTPS',()=>{
 for(const host of ['localhost','127.0.0.1','[::1]']){
  expect(privateAssetUrl('https://'+host+':3301/character-studio/index.html')?.href).toBe('http://'+host+':3301/api/character-studio/index.html');
  expect(privateAssetUrl('https://'+host+':3301/models/uploads/avatar.glb')?.protocol).toBe('http:');
 }
 expect(privateAssetUrl('https://mentoriafp.ieselrincon.es/character-studio/index.html')?.protocol).toBe('https:');
 expect(privateAssetUrl('https://localhost.evil.invalid/character-studio/index.html')?.protocol).toBe('https:');
});
it('protege variantes codificadas y diferencias de mayúsculas de subidas',()=>{
 expect(privateAssetUrl('http://localhost:3301/MODELS/%75ploads/avatar-100-200.glb')?.pathname).toBe('/api/legacy-avatar-files/avatar-100-200.glb');
});
it('no transforma otras páginas ni modelos del catálogo común',()=>{
 expect(privateAssetUrl('http://localhost:3301/es/admin')).toBeNull();expect(privateAssetUrl('http://localhost:3301/models/teacher.glb')).toBeNull();
});
it('rechaza porcentajes inválidos y codifica separadores en el nombre heredado',()=>{
 expect(()=>privateAssetUrl('http://localhost:3301/character-studio/%xy')).toThrow();expect(privateAssetUrl('http://localhost:3301/models/uploads/a%2Fb.glb')?.pathname).toBe('/api/legacy-avatar-files/a%2Fb.glb');
});
