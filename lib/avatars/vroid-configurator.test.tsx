// @vitest-environment jsdom
import React from 'react';
import {afterEach,it,expect,vi} from 'vitest';
import {cleanup,fireEvent,render,waitFor} from '@testing-library/react';
import {AvatarConfigurator} from '@/components/assistants/avatar-configurator';
import {defaultPresentation} from './config';
vi.mock('@/components/assistants/character-studio',()=>({CharacterStudio:()=> <button>Crear con CharacterStudio</button>}));
vi.mock('@/components/assistants/vroid-import',()=>({VRoidImport:({onPrepare}:any)=><button onClick={()=>onPrepare(new File(['original'],'Avatar.vrm'),{version:'1.0',title:'Prueba VRoid',authors:['Autor sintético'],permissions:[]})}>Preparar muestra VRoid</button>}));
vi.mock('@/components/chat/configured-avatar',()=>({ConfiguredAvatar:()=>null}));
vi.mock('@/components/assistants/personal-voice-library',()=>({PersonalVoiceLibrary:()=>null}));
vi.mock('@/components/assistants/voice-preview',()=>({VoicePreview:()=>null}));
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it('explica cada requisito y no envía un archivo manual hasta completar datos y permisos',async()=>{
 const fetcher=vi.fn(async(_url:string)=>({ok:true,json:async()=>[]}));vi.stubGlobal('fetch',fetcher);const view=render(<AvatarConfigurator value={defaultPresentation} onChange={vi.fn()} centreId="centre-a"/>);
 expect((view.getByRole('button',{name:'Validar y añadir'}) as HTMLButtonElement).disabled).toBe(true);
 fireEvent.change(view.getByLabelText('Archivo'),{target:{files:[new File(['synthetic'],'manual.vrm')]}});expect(view.getByText('manual.vrm')).toBeTruthy();expect((view.getByRole('button',{name:'Validar y añadir'}) as HTMLButtonElement).disabled).toBe(false);
 fireEvent.click(view.getByRole('button',{name:'Validar y añadir'}));expect(document.activeElement).toBe(view.getByLabelText('Procedencia'));expect(view.getByRole('alert').textContent).toContain('confirmación');
 fireEvent.change(view.getByLabelText('Procedencia'),{target:{value:'Modelo sintético propio de pruebas'}});fireEvent.change(view.getByLabelText('Licencia y atribución'),{target:{value:'Autoría propia; permiso de uso educativo'}});fireEvent.click(view.getByRole('button',{name:'Validar y añadir'}));const rights=view.getByLabelText('Confirmo que puedo usar y mostrar este modelo y sus texturas a los usuarios autorizados del centro.');expect(document.activeElement).toBe(rights);
 fireEvent.click(rights);expect(view.queryByRole('alert')).toBeNull();expect(view.getByText('Datos completos. Pulsa Validar y añadir para comprobar y guardar el modelo.')).toBeTruthy();fireEvent.change(view.getByLabelText('Archivo'),{target:{files:[]}});expect(view.getByText('manual.vrm')).toBeTruthy();expect(fetcher.mock.calls.some(([url])=>url==='/api/upload/avatar')).toBe(false);
});
it('prepara sin subir, exige licencia y confirmación y envía original al catálogo privado con su centro',async()=>{
 const onChange=vi.fn();let saved=false;
 const fetcher=vi.fn(async(url:string,options?:RequestInit)=>{if(url==='/api/upload/avatar'){saved=true;return {ok:true,json:async()=>({id:'vroid-id'})};}return {ok:true,json:async()=>url==='/api/teacher-avatars'&&saved?[{id:'vroid-id',centreId:'centre-a',name:'Avatar.vrm',metadata:{format:'vrm',triangles:1,importSource:'vroid-studio'}}]:[]};});vi.stubGlobal('fetch',fetcher);
 const view=render(<AvatarConfigurator value={defaultPresentation} onChange={onChange} centreId="centre-a"/>);
 fireEvent.click(view.getByText('Preparar muestra VRoid'));expect(view.getByText('Crear con CharacterStudio')).toBeTruthy();expect((view.getByLabelText('Licencia y atribución') as HTMLInputElement).value).toBe('');expect((view.getByLabelText('Procedencia') as HTMLInputElement).value).toContain('Autor sintético');expect(onChange).not.toHaveBeenCalled();expect(fetcher.mock.calls.some(([url])=>url==='/api/upload/avatar')).toBe(false);
 expect((view.getByRole('button',{name:'Validar y añadir'}) as HTMLButtonElement).disabled).toBe(false);fireEvent.click(view.getByRole('button',{name:'Validar y añadir'}));expect(view.getByRole('alert').textContent).toContain('licencia');expect(document.activeElement).toBe(view.getByLabelText('Licencia y atribución'));expect(fetcher.mock.calls.some(([url])=>url==='/api/upload/avatar')).toBe(false);fireEvent.click(view.getByLabelText('Confirmo que puedo usar y mostrar este modelo y sus texturas a los usuarios autorizados del centro.')); 
 fireEvent.change(view.getByLabelText('Licencia y atribución'),{target:{value:'Licencia de prueba del autor'}});fireEvent.click(view.getByRole('button',{name:'Validar y añadir'}));await waitFor(()=>expect(onChange).toHaveBeenCalledWith(expect.objectContaining({model:'asset',assetId:'vroid-id'})));
 const body=fetcher.mock.calls.find(([url])=>url==='/api/upload/avatar')![1]!.body as FormData;expect(body.get('importSource')).toBe('vroid-studio');expect(body.get('centreId')).toBe('centre-a');expect((body.get('file') as File).name).toBe('Avatar.vrm');expect(body.get('confirmed')).toBe('true');expect(body.get('license')).toBe('Licencia de prueba del autor');expect(view.getByRole('option',{name:'VRoid Studio · Avatar.vrm'})).toBeTruthy();
});
it('cambiar de centro descarta el VRM preparado y sus permisos sin modificar la selección guardada',async()=>{
 vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>[]})));const onChange=vi.fn(),view=render(<AvatarConfigurator value={defaultPresentation} onChange={onChange} centreId="centre-a"/>);
 fireEvent.click(view.getByText('Preparar muestra VRoid'));fireEvent.change(view.getByLabelText('Licencia y atribución'),{target:{value:'Licencia antigua'}});fireEvent.click(view.getByLabelText('Confirmo que puedo usar y mostrar este modelo y sus texturas a los usuarios autorizados del centro.'));
 view.rerender(<AvatarConfigurator value={defaultPresentation} onChange={onChange} centreId="centre-b"/>);await waitFor(()=>expect(view.queryByText(/Archivo preparado:/)).toBeNull());expect((view.getByLabelText('Licencia y atribución') as HTMLInputElement).value).toBe('');expect(onChange).not.toHaveBeenCalled();
});
