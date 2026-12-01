// @vitest-environment jsdom
import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,fireEvent,cleanup} from '@testing-library/react';
const spies=vi.hoisted(()=>({canvas:vi.fn(),unmount:vi.fn()}));
vi.mock('next/dynamic',()=>({default:()=>function FakeCanvas(props:any){spies.canvas(props);React.useEffect(()=>()=>spies.unmount(),[]);return React.createElement('button',{onClick:props.onFailure},'Simular fallo WebGL');}}));
import {LegacyCandidatePreview} from '@/components/assistants/legacy-candidate-preview';
import {LegacyAvatarReview} from '@/components/assistants/legacy-avatar-review';
afterEach(()=>{cleanup();vi.clearAllMocks();});
it('GLB se carga solo al abrir, no ofrece boca ficticia y libera el visor al cerrar',()=>{
 const view=render(React.createElement(LegacyCandidatePreview,{id:'synthetic',format:'glb'}));expect(spies.canvas).not.toHaveBeenCalled();fireEvent.click(view.getByText('Previsualizar copia revisada'));
 expect(view.queryByText('Probar boca (aa)')).toBeNull();expect(view.getByText(/GLB en pose base/)).toBeTruthy();expect(spies.canvas.mock.calls.at(-1)?.[0].assetUrl).toBe('/api/admin/avatar-legacy/synthetic/candidate');
 fireEvent.click(view.getByText('Cerrar previsualización'));expect(spies.unmount).toHaveBeenCalledOnce();
});
it('VRM mantiene su control aa y un fallo WebGL deja el informe disponible',()=>{
 const view=render(React.createElement(LegacyCandidatePreview,{id:'synthetic',format:'vrm'}));fireEvent.click(view.getByText('Previsualizar copia revisada'));fireEvent.click(view.getByText('Probar boca (aa)'));expect(spies.canvas.mock.calls.at(-1)?.[0].speaking).toBe(true);
 fireEvent.click(view.getByText('Simular fallo WebGL'));expect(view.getByRole('status').textContent).toContain('descarga privada y el informe');expect(view.queryByText('Dejar boca en reposo')).toBeNull();
});
it('cambiar revisión libera la escena y enlaza descarga, informe y selección de incorporación exactos',()=>{
 const onRevision=vi.fn(),revisions=[{id:'new',revision:'repaired',sha256:'a'.repeat(64),visualReview:{status:'corrected-with-observations',summary:'Nueva pose',findings:['Observación nueva'],date:'2026-10-19'}},{id:'old',revision:'base',sha256:'b'.repeat(64),visualReview:{status:'needs-repair',summary:'Pose antigua',findings:['Incidencia anterior'],date:'2026-10-19'}}];
 const view=render(React.createElement(LegacyCandidatePreview,{id:'synthetic',format:'glb',revisions,onRevision}));fireEvent.click(view.getByText('Previsualizar copia revisada'));expect(spies.canvas.mock.calls.at(-1)?.[0].assetUrl).toContain('revision=new');
 fireEvent.change(view.getByLabelText('Versión de la copia'),{target:{value:'old'}});expect(spies.unmount).toHaveBeenCalledOnce();expect(onRevision).toHaveBeenLastCalledWith('old');expect(view.getByRole('status').textContent).toContain('Pose antigua');expect(view.getByText('Descargar esta versión privada').getAttribute('href')).toContain('revision=old');expect(view.queryByText('Simular fallo WebGL')).toBeNull();
 fireEvent.click(view.getByText('Previsualizar copia revisada'));expect(spies.canvas.mock.calls.at(-1)?.[0].assetUrl).toContain('revision=old');
});
it('cambiar la copia invalida una confirmación de permisos realizada para otra versión',()=>{
 const rows=[{id:'synthetic',sourceName:'fixture.glb',sha256:'c'.repeat(64),review:{bytes:100,technical:'Synthetic'},candidateSha256:'a'.repeat(64),candidateMetadata:{format:'glb'},correctionId:'new',corrections:[{id:'new',revision:'repaired',sha256:'a'.repeat(64),report:{summary:'Nueva copia'}},{id:'old',revision:'base',sha256:'b'.repeat(64),report:{summary:'Copia anterior'}}]}];
 const view=render(React.createElement(LegacyAvatarReview,{rows,owners:[],centres:[]}));fireEvent.click(view.getByRole('checkbox'));expect((view.getByRole('checkbox') as HTMLInputElement).checked).toBe(true);
 fireEvent.change(view.getByLabelText('Versión de la copia'),{target:{value:'old'}});expect((view.getByRole('checkbox') as HTMLInputElement).checked).toBe(false);
});
