// @vitest-environment jsdom
import React from 'react';
import {TextDecoder,TextEncoder} from 'node:util';
vi.stubGlobal('TextDecoder',TextDecoder);vi.stubGlobal('TextEncoder',TextEncoder);
import {it,expect,vi,afterEach} from 'vitest';
import {render,fireEvent,screen,cleanup} from '@testing-library/react';
import {CharacterStudio} from '@/components/assistants/character-studio';
import {avatarFixture} from '@/scripts/avatars/fixtures.mjs';
vi.mock('next/dynamic',()=>({default:()=>()=>null}));
afterEach(cleanup);
it('recibe una exportación del editor y pide revisión sin subir ni publicar',()=>{
 const onExport=vi.fn();render(React.createElement(CharacterStudio,{onExport}));fireEvent.click(screen.getByRole('button',{name:'Crear con CharacterStudio'}));fireEvent.click(screen.getByRole('button',{name:'Editor avanzado original'}));const frame=screen.getByTitle('CharacterStudio privado') as HTMLIFrameElement,bytes=avatarFixture();const buffer=new window.ArrayBuffer(bytes.length);new window.Uint8Array(buffer).set(bytes);
 fireEvent(window,new MessageEvent('message',{origin:'https://evil.invalid',source:frame.contentWindow,data:{type:'AVATAR_DOWNLOADED',buffer,filename:'local.glb'}}));expect(onExport).not.toHaveBeenCalled();
 fireEvent(window,new MessageEvent('message',{origin:window.location.origin,source:frame.contentWindow,data:{type:'AVATAR_DOWNLOADED',buffer,filename:'local.glb'}}));expect(onExport).toHaveBeenCalledTimes(1);expect(onExport.mock.calls[0][0].name).toBe('local.glb');expect(screen.queryByRole('dialog')).toBeNull();expect(screen.getByRole('status').textContent).toContain('Revisa procedencia y licencia');
});
it('cerrar el editor revoca la recepción de sus exportaciones',()=>{
 const onExport=vi.fn();render(React.createElement(CharacterStudio,{onExport}));fireEvent.click(screen.getByRole('button',{name:'Crear con CharacterStudio'}));fireEvent.click(screen.getByRole('button',{name:'Editor avanzado original'}));const source=(screen.getByTitle('CharacterStudio privado') as HTMLIFrameElement).contentWindow;fireEvent.click(screen.getByRole('button',{name:'Cerrar editor'}));const bytes=avatarFixture();fireEvent(window,new MessageEvent('message',{origin:window.location.origin,source,data:{type:'AVATAR_DOWNLOADED',buffer:bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),filename:'local.glb'}}));expect(onExport).not.toHaveBeenCalled();
});
