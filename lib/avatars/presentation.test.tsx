// @vitest-environment jsdom
import React from 'react';
import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {render,fireEvent,cleanup} from '@testing-library/react';
import {defaultPresentation} from './config';
import {historicalAvatars} from './catalogue';
const spies=vi.hoisted(()=>({canvas:vi.fn()}));
vi.mock('next/dynamic',()=>({default:()=>function FakeCanvas(props:any){spies.canvas(props);return <button onClick={props.onFailure}>Simular pérdida WebGL</button>;}}));
import {ConfiguredAvatar} from '@/components/chat/configured-avatar';
beforeEach(()=>{vi.clearAllMocks();vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({getExtension:()=>null} as any);});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
it('todos los modelos antiguos usan el lienzo 3D de su selección con movimiento',()=>{
 const view=render(<ConfiguredAvatar config={defaultPresentation}/>);
 for(const item of historicalAvatars){
  view.rerender(<ConfiguredAvatar config={{...defaultPresentation,model:item.id,expression:'neutral'}}/>);
  expect(spies.canvas.mock.calls.at(-1)?.[0]).toMatchObject({config:{model:item.id},motion:true});expect(view.queryByRole('img')).toBeNull();
 }
});
it('la pérdida de contexto muestra un aviso sin sustituir el modelo',()=>{
 const view=render(<ConfiguredAvatar config={defaultPresentation}/>);
 fireEvent.click(view.getByText('Simular pérdida WebGL'));
 expect(view.getByRole('status').textContent).toContain('Puedes continuar con el chat');expect(view.queryByRole('img')).toBeNull();
});
it('cambiar de modelo después de un fallo restablece el visor en la nueva selección',()=>{
 const view=render(<ConfiguredAvatar config={{...defaultPresentation,model:'legacy-profe',expression:'neutral'}}/>);
 fireEvent.click(view.getByText('Simular pérdida WebGL'));
 view.rerender(<ConfiguredAvatar config={{...defaultPresentation,model:'legacy-robot',expression:'neutral'}}/>);
 expect(spies.canvas.mock.calls.at(-1)?.[0].config.model).toBe('legacy-robot');expect(view.queryByRole('status')).toBeNull();
});
it('sin avatar y legado no revisado no montan ni descargan un modelo sustituto',()=>{
 const view=render(<ConfiguredAvatar config={{...defaultPresentation,model:'none'}}/>);
 expect(spies.canvas).not.toHaveBeenCalled();view.rerender(<ConfiguredAvatar config={null} legacy/>);
 expect(view.getByRole('status').textContent).toContain('pendiente de revisión');expect(spies.canvas).not.toHaveBeenCalled();
});
it('un modelo privado sin acceso no se sustituye por el avatar inicial',()=>{
 const view=render(<ConfiguredAvatar config={{...defaultPresentation,model:'asset',assetId:'00000000-0000-4000-8000-000000000001',expression:'neutral'}}/>);
 expect(view.getByRole('status').textContent).toContain('Falta el acceso autorizado');expect(spies.canvas).not.toHaveBeenCalled();
});
