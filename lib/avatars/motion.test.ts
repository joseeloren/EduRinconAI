import {expect,it} from 'vitest';
import {avatarMotion} from './motion';

it('pausar deja todos los desplazamientos y expresiones en neutral, incluso hablando',()=>{
    expect(avatarMotion(10,true,false)).toEqual({lift:0,lean:0,turn:0,nod:0,mouth:0,blink:0});
});
it('los gestos se acotan y no acumulan desplazamientos en sesiones largas',()=>{
    for(const t of [0,.1,4.6,60,3600,86400,NaN,Infinity,-1]) {
        const m=avatarMotion(t,true,true);
        expect(m).toEqual(avatarMotion(t,true,true));
        expect(Math.abs(m.lift)).toBeLessThanOrEqual(.008);
        expect(Math.abs(m.lean)).toBeLessThanOrEqual(.018);
        expect(Math.abs(m.nod)).toBeLessThanOrEqual(.035);
        for(const value of Object.values(m))expect(Number.isFinite(value)).toBe(true);
        expect(m.mouth).toBeGreaterThanOrEqual(0);expect(m.mouth).toBeLessThanOrEqual(.42);
    }
});
it('la boca se cierra al pausar o terminar el audio y el parpadeo termina solo',()=>{
    expect(avatarMotion(1,true,true).mouth).toBeGreaterThan(0);
    expect(avatarMotion(1,false,true).mouth).toBe(0);
    expect(avatarMotion(4.675,false,true).blink).toBeCloseTo(1);
    expect(avatarMotion(4.8,false,true).blink).toBe(0);
});
