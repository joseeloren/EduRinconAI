import {it,expect} from 'vitest';
import {sameOrigin} from './same-origin';
it('acepta el Host visible aunque Next enlace otra dirección interna',()=>{
    expect(sameOrigin(new Request('http://127.0.0.1:3301/api/voice',{headers:{Host:'localhost:3301',Origin:'http://localhost:3301'}}))).toBe(true);
});
it('rechaza sitios y puertos ajenos y orígenes opacos',()=>{
    for(const origin of ['https://otro.invalid','http://localhost:3302','null'])expect(sameOrigin(new Request('http://localhost:3301/api/voice',{headers:{Host:'localhost:3301',Origin:origin}}))).toBe(false);
});
