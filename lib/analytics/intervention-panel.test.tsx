// @vitest-environment jsdom
import {afterEach,describe,it,expect,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {InterventionPanel} from '@/components/analytics/intervention-panel';
vi.mock('next-intl',()=>({useLocale:()=> 'es'}));
const item={rule:'satisfaction',label:'Satisfacción baja',suggestion:'Contrastar con el grupo.',numerator:10,denominator:5,value:2,threshold:3,comparison:'<=',policy:'perceived-help-patterns-v1',revision:0,state:'pending',history:[]};
const report={policy:item.policy,month:'2026-09',cellId:'a'.repeat(24),profile:{id:'00000000-0000-4000-8000-000000000010',revision:1,thresholds:{satisfaction:3},note:'Criterios sintéticos'},items:[item]};
const response=(body:unknown,status=200)=>Promise.resolve({ok:status===200,status,json:async()=>body});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
describe('pattern decision interface',()=>{
 it('shows evidence, submits expected revision and refreshes immutable history',async()=>{
  const fetch=vi.fn().mockImplementationOnce(()=>response(report)).mockImplementationOnce(()=>response({saved:true})).mockImplementationOnce(()=>response({...report,items:[{...item,revision:1,state:'action',history:[{revision:1,state:'action',note:'Revisar los ejemplos.',created_at:'2026-10-20'}]}]}));vi.stubGlobal('fetch',fetch);
  render(<InterventionPanel month={report.month} cellId={report.cellId}/>);
  await screen.findByText(/10 \/ 5 = 2.00/);
  fireEvent.change(screen.getByLabelText('Decisión'),{target:{value:'action'}});
  fireEvent.change(screen.getByLabelText(/Motivo, acción/),{target:{value:'Revisar los ejemplos.'}});
  fireEvent.click(screen.getByRole('button',{name:'Registrar decisión'}));
  await screen.findByText('Revisar los ejemplos.');
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toMatchObject({month:report.month,cellId:report.cellId,rule:'satisfaction',expectedRevision:0,expectedProfileId:report.profile.id,state:'action',note:'Revisar los ejemplos.'});
 });
 it('keeps the reason for review after a concurrent decision, without blind retry',async()=>{
  const fetch=vi.fn().mockImplementationOnce(()=>response(report)).mockImplementationOnce(()=>response({error:'Otra revisión se ha adelantado. Recarga antes de guardar.'},409));vi.stubGlobal('fetch',fetch);
  render(<InterventionPanel month={report.month} cellId={report.cellId}/>);await screen.findByText(/Satisfacción baja/);
  fireEvent.change(screen.getByLabelText(/Motivo, acción/),{target:{value:'Contraste docente realizado.'}});fireEvent.click(screen.getByRole('button',{name:'Registrar decisión'}));
  expect((await screen.findByRole('alert')).textContent).toContain('Recarga');expect((screen.getByLabelText(/Motivo, acción/) as HTMLTextAreaElement).value).toBe('Contraste docente realizado.');expect(fetch).toHaveBeenCalledTimes(2);
 });
 it('explains an empty result without claiming absence of difficulties',async()=>{
  vi.stubGlobal('fetch',vi.fn(()=>response({...report,items:[]})));render(<InterventionPanel month={report.month} cellId={report.cellId}/>);
  expect((await screen.findByText(/Ninguna regla activada/)).textContent).toContain('No demuestra ausencia de dificultades');expect(screen.queryByRole('button',{name:'Registrar decisión'})).toBeNull();
 });
 it('does not show the previous cohort after changing target',async()=>{
  vi.stubGlobal('fetch',vi.fn(()=>response(report)));const view=render(<InterventionPanel key="old" month={report.month} cellId={report.cellId}/>);await screen.findByText(/Satisfacción baja/);
  vi.stubGlobal('fetch',vi.fn(()=>new Promise(()=>{})));view.rerender(<InterventionPanel key="new" month="2026-08" cellId={'b'.repeat(24)}/>);
  await waitFor(()=>expect(screen.queryByText(/Satisfacción baja/)).toBeNull());expect(screen.getByRole('status').textContent).toContain('Cargando');
 });
});
