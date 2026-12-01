// @vitest-environment jsdom
import {afterEach,it,expect,vi} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {ThresholdPanel} from '@/components/analytics/threshold-panel';
import {DEFAULT_THRESHOLDS} from './threshold-config';
vi.mock('next-intl',()=>({useLocale:()=> 'es'}));
const centres=[{id:'a',name:'Centro ficticio A'},{id:'b',name:'Centro ficticio B'}];
const report={current:{revision:2,thresholds:DEFAULT_THRESHOLDS,note:'Criterios revisados'},history:[{id:'old',revision:1,thresholds:{...DEFAULT_THRESHOLDS,satisfaction:2},note:'Criterio anterior',created_at:'2026-10-20'}]};
const response=(body:unknown,status=200)=>Promise.resolve({ok:status===200,json:async()=>body});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it('copia valores históricos sin guardarlos ni perder el control de revisión vigente',async()=>{
 const fetch=vi.fn().mockImplementationOnce(()=>response({centres})).mockImplementationOnce(()=>response(report)).mockImplementationOnce(()=>response({revision:3})).mockImplementationOnce(()=>response({...report,current:{...report.current,revision:3}}));vi.stubGlobal('fetch',fetch);const saved=vi.fn();
 render(<ThresholdPanel onSaved={saved}/>);await screen.findByRole('option',{name:'Centro ficticio A'});fireEvent.change(screen.getByLabelText(/Centro que configurar/),{target:{value:'a'}});await screen.findByText('Criterios revisados',{exact:false});
 fireEvent.click(screen.getByRole('button',{name:'Copiar estos valores al formulario'}));expect(fetch).toHaveBeenCalledTimes(2);expect((screen.getByLabelText('Satisfacción: media máxima') as HTMLInputElement).value).toBe('2');
 fireEvent.change(screen.getByLabelText(/Motivo y contraste/),{target:{value:'Contraste sintético suficiente.'}});fireEvent.click(screen.getByRole('button',{name:'Guardar nueva revisión de criterios'}));await screen.findByText('Nueva revisión de criterios guardada.');expect(JSON.parse(fetch.mock.calls[2][1].body)).toMatchObject({centreId:'a',expectedRevision:2,thresholds:{satisfaction:2}});expect(saved).toHaveBeenCalledTimes(1);
});
it('cambiar de centro limpia el motivo y no conserva campos del centro anterior',async()=>{
 const fetch=vi.fn().mockImplementationOnce(()=>response({centres})).mockImplementationOnce(()=>response(report)).mockImplementationOnce(()=>new Promise(()=>{}));vi.stubGlobal('fetch',fetch);render(<ThresholdPanel onSaved={()=>{}}/>);await screen.findByRole('option',{name:'Centro ficticio A'});fireEvent.change(screen.getByLabelText(/Centro que configurar/),{target:{value:'a'}});await screen.findByLabelText(/Motivo y contraste/);fireEvent.change(screen.getByLabelText(/Motivo y contraste/),{target:{value:'Motivo solo del centro A.'}});fireEvent.change(screen.getByLabelText(/Centro que configurar/),{target:{value:'b'}});expect(screen.queryByLabelText(/Motivo y contraste/)).toBeNull();expect(screen.getByText('Cargando criterios…')).toBeTruthy();
});
