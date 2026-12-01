import {describe,it,expect} from 'vitest';
import {listingOptions,listingPage,listingHref} from './listing';
describe('listados de asistentes',()=>{
 it('acota páginas y tamaños sin aceptar parámetros ambiguos',()=>{
  expect(listingOptions({page:'-4',size:'9999',view:'unknown'})).toEqual({page:1,pageSize:12,view:'cards'});
  expect(listingOptions({page:['1','2'],size:['12','48'],view:['list','cards']})).toEqual({page:1,pageSize:12,view:'cards'});
  expect(listingOptions({page:'1e1000'}).page).toBe(1);
 });
 it('ajusta una página desaparecida o desbordada sin perder los resultados',()=>{
  expect(listingPage(25,listingOptions({page:'999',size:'12',view:'list'}))).toEqual({page:3,pages:3,pageSize:12,view:'list',offset:24,total:25});
  expect(listingPage(0,listingOptions({page:'8'}))).toMatchObject({page:1,pages:1,offset:0});
 });
 it('recorre todos los elementos sin huecos ni repeticiones',()=>{
  const ids=Array.from({length:53},(_,i)=>i),seen=[];
  for(let n=1;n<=5;n++){const p=listingPage(ids.length,listingOptions({page:String(n)}));seen.push(...ids.slice(p.offset,p.offset+p.pageSize));}
  expect(seen).toEqual(ids);
 });
 it('conserva vista, tamaño y filtros al navegar y elimina parámetros duplicados de control',()=>{
  const url=new URL(listingHref('/teacher',{page:['1','2'],view:'list',size:'24',q:'cocina & redes',tag:['A','B']},{page:3}),'https://example.invalid');
  expect(url.searchParams.getAll('page')).toEqual(['3']);expect(url.searchParams.get('view')).toBe('list');expect(url.searchParams.get('size')).toBe('24');expect(url.searchParams.get('q')).toBe('cocina & redes');expect(url.searchParams.getAll('tag')).toEqual(['A','B']);
 });
});
