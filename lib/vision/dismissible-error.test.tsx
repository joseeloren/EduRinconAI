// @vitest-environment jsdom
import React,{useState} from 'react';import {render,screen,fireEvent,cleanup} from '@testing-library/react';import {it,expect,afterEach} from 'vitest';
import {DismissibleError} from '@/components/chat/dismissible-error';
afterEach(cleanup);
it('el aviso largo se puede cerrar sin enviar el formulario y volver a mostrar otro fallo',()=>{
 let submits=0;function Fixture(){const [error,setError]=useState('Fallo '.repeat(80));return <form onSubmit={e=>{e.preventDefault();submits++;}}>{error&&<DismissibleError onClose={()=>setError('')}>{error}</DismissibleError>}<button type="button" onClick={()=>setError('Otro fallo')}>Fallar</button></form>;}
 render(<Fixture/>);fireEvent.click(screen.getByRole('button',{name:'Cerrar aviso'}));expect(screen.queryByRole('alert')).toBeNull();expect(submits).toBe(0);fireEvent.click(screen.getByText('Fallar'));expect(screen.getByRole('alert').textContent).toContain('Otro fallo');
});
