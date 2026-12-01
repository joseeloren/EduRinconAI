// @vitest-environment jsdom
import React,{useState} from 'react';
import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,waitFor} from '@testing-library/react';
import {AvatarConfigurator} from '@/components/assistants/avatar-configurator';
import {defaultPresentation,type AvatarPresentation} from './config';
import {historicalAvatars} from './catalogue';
vi.mock('@/components/assistants/character-studio',()=>({CharacterStudio:()=>null}));
vi.mock('@/components/chat/configured-avatar',()=>({ConfiguredAvatar:({config}:any)=><output data-testid="preview">{config.model}</output>}));
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
function Form({initial=defaultPresentation}:{initial?:AvatarPresentation|null}){
 const [value,setValue]=useState(initial);
 return <AvatarConfigurator value={value} onChange={setValue} centreId="centre-a"/>;
}
it('permite elegir los ocho modelos antiguos al crear, sin incluir archivos privados de otro centro',async()=>{
 vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:true,json:async()=>[{id:'foreign',name:'Privado ajeno',centreId:'centre-b'}]}));
 const view=render(<Form/>);await waitFor(()=>expect(fetch).toHaveBeenCalled());
 expect(view.queryByText('Privado ajeno')).toBeNull();
 for(const item of historicalAvatars){fireEvent.change(view.getByLabelText('Modelo'),{target:{value:item.id}});expect(view.getByTestId('preview').textContent).toBe(item.id);expect((view.getByLabelText('Expresión del catálogo') as HTMLSelectElement).disabled).toBe(true);}
 fireEvent.change(view.getByLabelText('Modelo'),{target:{value:'mentor'}});
 expect((view.getByLabelText('Expresión del catálogo') as HTMLSelectElement).disabled).toBe(false);
});
it('edita una referencia histórica sin configuración y reabre una selección guardada',async()=>{
 vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:true,json:async()=>[]}));
 const view=render(<Form initial={null}/>);fireEvent.click(view.getByText('Configurar avatar de esta versión'));
 fireEvent.change(view.getByLabelText('Modelo'),{target:{value:'legacy-cesium'}});expect(view.getByTestId('preview').textContent).toBe('legacy-cesium');view.unmount();
 const saved=render(<Form initial={{...defaultPresentation,model:'legacy-cesium',expression:'neutral',gesture:'none'}}/>);
 expect((saved.getByLabelText('Modelo') as HTMLSelectElement).value).toBe('legacy-cesium');
 await waitFor(()=>expect(vi.mocked(fetch).mock.calls.filter(c=>c[0]==='/api/teacher-avatars')).toHaveLength(2));
});

it('una ficha existente permite cambiar fuente, voz y velocidad junto con su avatar',async()=>{
 vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:true,json:async()=>[]}));
 const view=render(<Form initial={{...defaultPresentation,voiceSource:'piper',voiceId:'en_GB-cori-medium'}}/>);
 expect((view.getByLabelText('Voz local') as HTMLSelectElement).value).toBe('en_GB-cori-medium');
 fireEvent.change(view.getByLabelText('Voz local'),{target:{value:'es_ES-davefx-medium'}});
 expect((view.getByLabelText('Voz local') as HTMLSelectElement).value).toBe('es_ES-davefx-medium');
 fireEvent.change(view.getByLabelText('Velocidad inicial'),{target:{value:'1.25'}});
 expect((view.getByLabelText('Velocidad inicial') as HTMLSelectElement).value).toBe('1.25');
 fireEvent.change(view.getByLabelText('Fuente de voz'),{target:{value:'browser'}});
 expect(view.getByLabelText('Voz del navegador')).toBeTruthy();
 expect(view.getByLabelText('Modelo')).toBeTruthy();
 await waitFor(()=>expect(fetch).toHaveBeenCalled());
});

it('ofrece los cuatro perfiles OmniVoice con el servicio preparado',async()=>{
 vi.stubGlobal('fetch',vi.fn(async(url)=>({ok:true,json:async()=>url==='/api/voice'?{providers:[{id:'omnivoice',available:true}]}:[]})));
 const view=render(<Form/>);await waitFor(()=>expect((view.getByRole('option',{name:'OmniVoice local · experimental'}) as HTMLOptionElement).disabled).toBe(false));
 fireEvent.change(view.getByLabelText('Fuente de voz'),{target:{value:'omnivoice'}});
 const voice=view.getByLabelText('Voz OmniVoice') as HTMLSelectElement;expect(voice.options).toHaveLength(4);expect(voice.value).toBe('omni-es-female');
 fireEvent.change(voice,{target:{value:'omni-en-male'}});expect(voice.value).toBe('omni-en-male');
});
it('un servicio no preparado mantiene OmniVoice deshabilitado sin retirar Piper',async()=>{
 vi.stubGlobal('fetch',vi.fn(async(url)=>({ok:true,json:async()=>url==='/api/voice'?{providers:[{id:'omnivoice',available:false}]}:[]})));
 const view=render(<Form/>);await waitFor(()=>expect(fetch).toHaveBeenCalled());
 expect((view.getByRole('option',{name:'OmniVoice local · no preparado'}) as HTMLOptionElement).disabled).toBe(true);expect(view.getByRole('option',{name:'Piper local · español e inglés'})).toBeTruthy();
});
