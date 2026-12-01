// @vitest-environment jsdom
import React,{createRef} from 'react';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {ImagePicker} from '@/components/chat/image-picker';

afterEach(cleanup);
const props={enabled:true,mode:'ocr',busy:false,inputRef:createRef<HTMLInputElement>(),onChange:vi.fn(),onUnavailable:vi.fn()};

it('ofrece un selector nativo accesible y entrega la imagen seleccionada al chat',()=>{
 const onChange=vi.fn();render(<ImagePicker {...props} onChange={onChange}/>);
 const input=screen.getByLabelText('Adjuntar imagen') as HTMLInputElement;
 expect(input.type).toBe('file');expect(input.disabled).toBe(false);
 expect(input.accept).toBe('image/png,image/jpeg,image/webp');expect(input.multiple).toBe(true);
 const image=new File(['synthetic'],'captura.png',{type:'image/png'});
 fireEvent.change(input,{target:{files:[image]}});
 expect(onChange).toHaveBeenCalledOnce();expect(input.files?.[0]).toBe(image);
});

it.each([
 ['disabled','Esta versión no admite imágenes.'],
 ['ocr','El lector visual local no está configurado.'],
 ['vision','El modelo visual no está disponible'],
])('explica el bloqueo %s al pulsar, sin ofrecer adjuntos que el servidor rechazaría',(mode,message)=>{
 const onUnavailable=vi.fn();const view=render(<ImagePicker {...props} enabled={false} mode={mode} onUnavailable={onUnavailable}/>);
 fireEvent.click(screen.getByRole('button',{name:'Adjuntar imagen'}));
 expect(onUnavailable.mock.calls[0][0]).toContain(message);
 expect(view.container.querySelector('input[type=file]')).toBeNull();
});

it('explica la espera durante una respuesta y recupera el selector al terminar',()=>{
 const onUnavailable=vi.fn();const view=render(<ImagePicker {...props} busy onUnavailable={onUnavailable}/>);
 fireEvent.click(screen.getByRole('button',{name:'Adjuntar imagen'}));
 expect(onUnavailable.mock.calls[0][0]).toContain('Espera a que termine');
 view.rerender(<ImagePicker {...props}/>);
 expect((screen.getByLabelText('Adjuntar imagen') as HTMLInputElement).type).toBe('file');
});
