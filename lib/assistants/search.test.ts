import {it,expect} from 'vitest';
import {PgDialect} from 'drizzle-orm/pg-core';
import {searchOptions,searchWords,matchesAssistantSearch} from './search';
import {assistantSearchWhere,assistantSearchOrder} from './search-sql';
it('acota texto, referencias y parámetros ambiguos',()=>{
 expect(searchOptions({q:['a','b'],status:'BOGUS',visibility:'x',sort:'drop table',course:'other'})).toEqual({q:'',centre:'',course:'',status:'',visibility:'',sort:'newest'});
 expect(searchOptions({q:'x'.repeat(200)}).q).toHaveLength(120);
 expect(searchWords('  CONTABILIDAD básica  ')).toEqual(['contabilidad','basica']);
 expect(searchWords('a b c d e f g h i')).toHaveLength(8);
});
it('busca todas las palabras sin distinguir acentos ni mayúsculas y filtra el curso publicado',()=>{
 const item={name:'Hardware BÁSICO',description:'Mantenimiento en el aula',courseId:'00000000-0000-4000-8000-000000000000'};
 expect(matchesAssistantSearch(item,searchOptions({q:'basico AULA'}))).toBe(true);
 expect(matchesAssistantSearch(item,searchOptions({q:'basico cocina'}))).toBe(false);
 expect(matchesAssistantSearch(item,searchOptions({course:'none'}))).toBe(false);
 expect(matchesAssistantSearch({...item,courseId:null},searchOptions({course:'none'}))).toBe(true);
 expect(matchesAssistantSearch(item,searchOptions({course:item.courseId}))).toBe(true);
});
it('parametriza el texto y escapa comodines sin buscar en instrucciones privadas',()=>{
 const dialect=new PgDialect(),q="50% A_B \\ ' OR 1=1";
 const statement=dialect.sqlToQuery(assistantSearchWhere(searchOptions({q,status:'DRAFT',visibility:'private',centre:'none'}))!);
 expect(statement.sql).not.toContain('OR 1=1');expect(statement.sql).not.toContain('system_prompt');
 expect(statement.params).toContain('%50\\%%');expect(statement.params).toContain('%a\\_b%');
 expect(statement.sql).toContain('is null');expect(statement.params).toContain('DRAFT');expect(statement.params).toContain(0);
 for(const sort of ['newest','oldest','updated','name'])expect(assistantSearchOrder(sort)).toHaveLength(2);
});
