// @vitest-environment jsdom
import React from 'react';
import {afterEach,expect,it,vi} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {OcrObservation} from '@/components/chat/ocr-observation';
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it('muestra análisis e incertidumbres de una fotografía sin texto',async()=>{
 vi.stubGlobal('fetch',vi.fn().mockResolvedValue(Response.json({width:640,height:480,originalHash:'synthetic',ocr:{text:'',confidence:null,engine:'vision:synthetic',visual:{description:'Dos gatos sobre un sofá.',uncertainties:'No se puede saber su edad.',usable:true}}})));
 const {container}=render(<OcrObservation url="/api/chat/synthetic/images/photo"/>);
 const details=container.querySelector('details')!;details.open=true;fireEvent(details,new Event('toggle'));
 expect(await screen.findByText('Dos gatos sobre un sofá.')).toBeTruthy();expect(screen.getByText('Incertidumbres: No se puede saber su edad.')).toBeTruthy();expect(screen.queryByText(/Índice OCR 0/)).toBeNull();
});
