// @vitest-environment jsdom
import React from 'react';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
vi.mock('next-intl',()=>({useLocale:()=> 'es'}));
vi.mock('@/i18n/navigation',()=>({Link:({children,href}:any)=><a href={href}>{children}</a>}));
import {StudentAssignment} from '@/components/assistants/student-assignment';
let assigned=false,groupAssigned=false,fail=false;
beforeEach(()=>{assigned=false;groupAssigned=false;fail=false;vi.stubGlobal('fetch',vi.fn(async(url:string,options:any={})=>{
 if(fail)return Response.json({error:'No disponible'},{status:503});
 if(options.method){if(url.includes('/groups'))groupAssigned=options.method==='POST';else assigned=options.method==='POST';return Response.json({success:true});}
 if(url.includes('/groups'))return Response.json([{id:'group',name:'Grupo A',courseName:'Curso A',periodName:'2026',assigned:groupAssigned,canAssign:true,reason:''},{id:'archived',name:'Grupo archivado',courseName:'Curso A',periodName:'2025',assigned:false,canAssign:false,reason:'Grupo archivado'}]);
 if(url.includes('/assign'))return Response.json(assigned?[{id:'link',active:true,user:{id:'student',name:'Áurea',username:'aurea_usuario'}}]:[]);
 return Response.json([{id:'student',name:'Áurea',username:'aurea_usuario'}]);
}));});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it('asigna y desasigna estudiantes sin mostrar correos ficticios',async()=>{render(<StudentAssignment assistantId="assistant"/>);fireEvent.click(await screen.findByRole('button',{name:'Asignar: Áurea'}));fireEvent.click(await screen.findByRole('button',{name:'Desasignar: Áurea'}));expect(await screen.findByRole('button',{name:'Asignar: Áurea'})).toBeTruthy();const calls=(fetch as any).mock.calls;expect(calls.some(([u,o]:any)=>u.endsWith('/assign')&&o?.body===JSON.stringify({studentId:'student'}))).toBe(true);expect(calls.some(([u,o]:any)=>u.endsWith('?studentId=student')&&o?.method==='DELETE')).toBe(true);expect(screen.queryByText(/users.invalid/)).toBeNull();});
it('asigna y retira grupos y deshabilita grupos incompatibles',async()=>{render(<StudentAssignment assistantId="assistant"/>);const add=await screen.findByRole('button',{name:'Asignar grupo: Grupo A'});expect((screen.getByRole('button',{name:'Asignar grupo: Grupo archivado'}) as HTMLButtonElement).disabled).toBe(true);fireEvent.click(add);fireEvent.click(await screen.findByRole('button',{name:'Desasignar grupo: Grupo A'}));expect(await screen.findByRole('button',{name:'Asignar grupo: Grupo A'})).toBeTruthy();expect((fetch as any).mock.calls.some(([u,o]:any)=>u.endsWith('/groups')&&o?.method==='DELETE'&&o.body===JSON.stringify({groupId:'group'}))).toBe(true);});
it('busca por nombre sin tildes y por usuario',async()=>{render(<StudentAssignment assistantId="assistant"/>);await screen.findByRole('button',{name:'Asignar: Áurea'});const search=screen.getByLabelText('Buscar estudiantes por nombre o usuario');fireEvent.change(search,{target:{value:'aurea_usuario'}});expect(screen.getByRole('button',{name:'Asignar: Áurea'})).toBeTruthy();fireEvent.change(search,{target:{value:'aurea'}});expect(screen.getByRole('button',{name:'Asignar: Áurea'})).toBeTruthy();fireEvent.change(search,{target:{value:'otra'}});expect(screen.queryByRole('button',{name:'Asignar: Áurea'})).toBeNull();});
it('muestra errores de carga y permite reintentar sin dar por válidos los datos',async()=>{fail=true;render(<StudentAssignment assistantId="assistant"/>);await waitFor(()=>expect(screen.getAllByRole('alert').length).toBe(2));expect(screen.queryByRole('button',{name:'Asignar: Áurea'})).toBeNull();fail=false;for(const retry of screen.getAllByRole('button',{name:'Reintentar'}))fireEvent.click(retry);expect(await screen.findByRole('button',{name:'Asignar: Áurea'})).toBeTruthy();});
