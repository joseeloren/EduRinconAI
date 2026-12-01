import {describe,it,expect} from 'vitest';
import {tunnelArgs} from '../../scripts/inference/tunnel-config.mjs';
const profile={host:'sites.example.org',user:'a-b-123',port:443,localPort:18081,remotePort:8000};
describe('túnel RTX privado',()=>{
 it('limita ambos extremos a loopback y conserva autenticación y host conocido',()=>{const args=tunnelArgs(profile);expect(args).toContain('127.0.0.1:18081:127.0.0.1:8000');expect(args).toContain('StrictHostKeyChecking=yes');expect(args).toContain('BatchMode=yes');expect(args.at(-1)).toBe('a-b-123@sites.example.org');});
 it('rechaza argumentos, opciones, puertos e inyecciones de shell no permitidos',()=>{for(const p of [{...profile,host:'-oProxyCommand=bad'},{...profile,user:'test; echo bad'},{...profile,localPort:80},{...profile,port:65536},{...profile,port:3.5},{...profile,password:'private'},{...profile,identityFile:'other'}])expect(()=>tunnelArgs(p)).toThrow();});
});
