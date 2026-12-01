'use client';

import {Image as ImageIcon} from 'lucide-react';
import type {ChangeEventHandler, Ref} from 'react';
import {imageMessage} from '@/lib/vision/messages';

export function imagePickerHint(enabled:boolean,mode:string,english=false){
    if(!enabled)return imageMessage(mode==='ocr'?'OCR_UNAVAILABLE':mode==='vision'?'VISION_UNAVAILABLE':'IMAGE_DISABLED',english)+(mode==='disabled'?(english?' Start a new conversation after the new version is saved.':' Inicia una conversación nueva después de guardar la nueva versión.'):'');
    return english?'Attach up to two PNG, JPEG or WebP images (20 MB each; large photos are resized before sending) to analyze photos, diagrams and text. Write a question.': 'Adjunta hasta dos imágenes PNG, JPEG o WebP (20 MB cada una; las fotos grandes se adaptan antes de enviarlas) para analizar fotografías, diagramas y texto. Escribe una pregunta.';
}

export function ImagePicker({enabled,mode,busy,english=false,inputRef,onChange,onUnavailable}:{enabled:boolean;mode:string;busy:boolean;english?:boolean;inputRef:Ref<HTMLInputElement>;onChange:ChangeEventHandler<HTMLInputElement>;onUnavailable:(message:string)=>void}){
    const label=english?'Attach image':'Adjuntar imagen';
    const hint=imagePickerHint(enabled,mode,english);
    // The native file input receives the user gesture directly, including on mobile browsers.
    return <div className="relative shrink-0 rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200 focus-within:ring-2 focus-within:ring-blue-500" title={hint}>
        <span className="flex p-2" aria-hidden="true"><ImageIcon className="h-5 w-5"/></span>
        {enabled&&!busy?<input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" multiple aria-label={label} onChange={onChange} className="absolute inset-0 h-full w-full cursor-pointer opacity-0"/>:
        <button type="button" aria-label={label} className="absolute inset-0 h-full w-full rounded-full" onClick={()=>onUnavailable(busy?(english?'Wait for the response or cancel it before attaching an image.':'Espera a que termine la respuesta o cancélala antes de adjuntar una imagen.'):hint)}/>}
    </div>;
}
