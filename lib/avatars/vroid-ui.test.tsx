// @vitest-environment jsdom
import React from 'react';
import {afterEach,it,expect,vi} from 'vitest';
import {cleanup,fireEvent,render,waitFor} from '@testing-library/react';
import {TextEncoder,TextDecoder} from 'node:util';
import {VRoidImport} from '@/components/assistants/vroid-import';
import {vrmFixture,avatarFixture} from '@/scripts/avatars/fixtures.mjs';
vi.stubGlobal('TextDecoder',TextDecoder);vi.stubGlobal('TextEncoder',TextEncoder);
afterEach(cleanup);
const file=(bytes=vrmFixture(),name='avatar.vrm')=>Object.assign(new File([bytes],name),{arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length)});
it('prepara el original solo tras la acción explícita, muestra permisos y no sube ni concede una licencia',async()=>{
 const onPrepare=vi.fn(),view=render(<VRoidImport onPrepare={onPrepare}/>);fireEvent.click(view.getByRole('button',{name:'Usar avatar de VRoid Studio'}));
 const original=file();fireEvent.change(view.getByLabelText('Archivo VRM de VRoid Studio'),{target:{files:[original]}});await view.findByText('Synthetic CC0 rig');expect(onPrepare).not.toHaveBeenCalled();expect(view.getByText('Permisos declarados en el archivo')).toBeTruthy();
 fireEvent.click(view.getByRole('button',{name:'Preparar VRM para mi catálogo'}));expect(onPrepare).toHaveBeenCalledTimes(1);expect(onPrepare.mock.calls[0][0]).toBe(original);expect(view.queryByRole('dialog')).toBeNull();
});
it('rechaza proyectos de edición y GLB disfrazado; descarta lecturas tardías al cerrar',async()=>{
 const onPrepare=vi.fn(),view=render(<VRoidImport onPrepare={onPrepare}/>);fireEvent.click(view.getByRole('button',{name:'Usar avatar de VRoid Studio'}));
 fireEvent.change(view.getByLabelText('Archivo VRM de VRoid Studio'),{target:{files:[file(avatarFixture(),'fake.vrm')]}});await view.findByRole('alert');expect((view.getByRole('button',{name:'Preparar VRM para mi catálogo'}) as HTMLButtonElement).disabled).toBe(true);
 fireEvent.change(view.getByLabelText('Archivo VRM de VRoid Studio'),{target:{files:[file(vrmFixture(),'project.vroid')]}});await waitFor(()=>expect(view.getByRole('alert').textContent).toContain('.vroid'));
 let finish!:(v:ArrayBuffer)=>void;const slow=Object.assign(file(),{arrayBuffer:()=>new Promise<ArrayBuffer>(resolve=>{finish=resolve;})});fireEvent.change(view.getByLabelText('Archivo VRM de VRoid Studio'),{target:{files:[slow]}});fireEvent.click(view.getByRole('button',{name:'Close'}));const bytes=vrmFixture();finish(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length) as ArrayBuffer);fireEvent.click(view.getByRole('button',{name:'Usar avatar de VRoid Studio'}));await waitFor(()=>expect((view.getByRole('button',{name:'Preparar VRM para mi catálogo'}) as HTMLButtonElement).disabled).toBe(true));expect(onPrepare).not.toHaveBeenCalled();expect(view.queryByText('Synthetic CC0 rig')).toBeNull();
});
