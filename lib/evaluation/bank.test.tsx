// @vitest-environment jsdom
import {afterEach,it,expect,vi} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {EvaluationBank} from '@/components/evaluation/bank';
import {EVALUATION_RUBRIC,evaluationSummary} from './config';
const content={title:'Caso ficticio',prompt:'Pregunta sintética común',referenceText:'Referencia de ejemplo sin datos personales',expected:'Respuesta esperada con límites',note:'Primera versión de ejemplo',syntheticConfirmed:true,rubric:EVALUATION_RUBRIC};
const version=(name:string)=>({id:name,number:1,owner_id:'teacher',centre_id:'centre',canManage:true,content:{...content,title:name},sha256:'a'.repeat(64)});
const response=(body:unknown)=>Promise.resolve({ok:true,json:async()=>body});
const catalogue={centres:[{id:'centre',name:'Centro ficticio'}],reviewers:[],cases:[{id:'A',number:1,title:'A'},{id:'B',number:1,title:'B'}]};
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it('crea un caso con confirmación expresa y sin inventar una rúbrica en el cliente',async()=>{
 const fetch=vi.fn((url:string,options?:RequestInit)=>{if(options?.method==='POST')return response({caseId:'A',version:{id:'A'}});if(url==='/api/evaluations')return response(catalogue);if(url.includes('&sources'))return response([]);if(url.includes('?version='))return response({canManage:true,answers:[],summary:evaluationSummary([]),selfReviews:0});return response({versions:[version('A')],nextBefore:null});});vi.stubGlobal('fetch',fetch);
 render(<EvaluationBank actorId="teacher" centreId="centre" locale="es"/>);await screen.findByRole('button',{name:'Nuevo caso sintético'});fireEvent.click(screen.getByRole('button',{name:'Nuevo caso sintético'}));
 for(const [name,value] of [['Título del caso',content.title],['Pregunta común',content.prompt],['Corpus sintético común (texto de referencia)',content.referenceText],['Respuesta esperada y límites',content.expected],['Motivo de esta versión',content.note]])fireEvent.change(screen.getByLabelText(name),{target:{value}});
 fireEvent.click(screen.getByLabelText(/He revisado que pregunta/));fireEvent.click(screen.getByRole('button',{name:'Guardar versión del caso'}));
 await waitFor(()=>expect(fetch.mock.calls.some(([,opts])=>opts?.method==='POST')).toBe(true));const body=JSON.parse(String(fetch.mock.calls.find(([,opts])=>opts?.method==='POST')![1]!.body));expect(body).toMatchObject({centreId:'centre',reviewerId:null,content:{syntheticConfirmed:true,title:content.title}});expect(body.content).not.toHaveProperty('rubric');
});
it('descarta respuestas tardías al seleccionar otro caso',async()=>{
 let finishA:(value:any)=>void=()=>{};
 const fetch=vi.fn((url:string)=>{if(url==='/api/evaluations')return response(catalogue);if(url==='/api/evaluations/A')return new Promise(resolve=>{finishA=resolve;});if(url==='/api/evaluations/B')return response({versions:[version('B')],nextBefore:null});if(url.includes('&sources'))return response([]);return response({canManage:true,answers:[],summary:evaluationSummary([]),selfReviews:0});});vi.stubGlobal('fetch',fetch);
 render(<EvaluationBank actorId="teacher" centreId="centre" locale="es"/>);await screen.findByRole('option',{name:'A · v1'});const select=screen.getByLabelText(/Caso \(primeros/);fireEvent.change(select,{target:{value:'A'}});fireEvent.change(select,{target:{value:'B'}});await screen.findByRole('heading',{name:'Caso v1: B'});finishA({ok:true,json:async()=>({versions:[version('A')],nextBefore:null})});await waitFor(()=>expect(screen.getByRole('heading',{name:'Caso v1: B'})).toBeTruthy());expect(screen.queryByRole('heading',{name:'Caso v1: A'})).toBeNull();
});
