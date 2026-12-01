// @vitest-environment jsdom
import React from 'react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {cleanup,render,screen} from '@testing-library/react';
import {ConfiguredAvatar} from '@/components/chat/configured-avatar';
import {defaultPresentation} from './config';
vi.mock('next/dynamic',()=>({default:()=>({motion,speaking,config}:{motion:boolean;speaking:boolean;config:any})=><div data-testid="canvas" data-model={config.model} data-motion={String(motion)} data-speaking={String(speaking)}/>}));
beforeEach(()=>{
 localStorage.clear();
 window.matchMedia=vi.fn().mockReturnValue({matches:true,addEventListener:vi.fn(),removeEventListener:vi.fn()});
 vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({getExtension:()=>null} as any);
});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
const professor={...defaultPresentation,model:'legacy-profe' as const,expression:'neutral' as const,gesture:'none' as const,mode:'static' as const};
it('Profesor Base inicia en 3D animado incluso con una ficha histórica estática',()=>{
 render(<ConfiguredAvatar config={professor}/>);
 expect(screen.getByTestId('canvas').getAttribute('data-motion')).toBe('true');
 expect(screen.getByTestId('canvas').getAttribute('data-model')).toBe('legacy-profe');
 expect(screen.queryByRole('button')).toBeNull();expect(professor.gesture).toBe('none');expect(professor.mode).toBe('static');
});
it('una preferencia antigua de modo ligero no desactiva el 3D al reabrir',()=>{
 localStorage.setItem('mentoria.avatar-view.v1:user-a:legacy-profe',JSON.stringify({revision:1,mode:'light'}));
 const view=render(<ConfiguredAvatar config={professor} preferenceScope="user-a"/>);view.unmount();
 render(<ConfiguredAvatar config={professor} preferenceScope="user-a"/>);
 expect(screen.getByTestId('canvas').getAttribute('data-motion')).toBe('true');
});
it('no condiciona la animación al ancho ni al ajuste de movimiento reducido del sistema',()=>{
 Object.defineProperty(window,'innerWidth',{configurable:true,value:390});
 render(<ConfiguredAvatar config={professor}/>);
 expect(screen.getByTestId('canvas').getAttribute('data-motion')).toBe('true');expect(window.matchMedia).not.toHaveBeenCalled();
});
it('al hablar y terminar mantiene animación y comunica el estado real del audio',()=>{
 const view=render(<ConfiguredAvatar config={professor} speaking/>);
 expect(screen.getByTestId('canvas').getAttribute('data-speaking')).toBe('true');
 view.rerender(<ConfiguredAvatar config={professor} speaking={false}/>);
 expect(screen.getByTestId('canvas').getAttribute('data-speaking')).toBe('false');expect(screen.getByTestId('canvas').getAttribute('data-motion')).toBe('true');
});
it('sin WebGL muestra aviso sin ofrecer modo ligero ni descargar el lienzo',()=>{
 vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(null);render(<ConfiguredAvatar config={professor}/>);
 expect(screen.queryByTestId('canvas')).toBeNull();expect(screen.getByRole('status').textContent).toContain('WebGL');expect(screen.queryByRole('img')).toBeNull();expect(screen.queryByRole('button')).toBeNull();
});
