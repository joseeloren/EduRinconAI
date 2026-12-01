import {it,expect} from 'vitest';
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {adaptKtx} from './ktx-csp';
it('inicializa el WASM KTX instalado con la generación de JavaScript deshabilitada',async()=>{
 const root=path.resolve('public/character-studio/ktx2'),source=fs.readFileSync(path.join(root,'libktx.js'),'utf8');const code=adaptKtx(source);
 expect(code).not.toMatch(/new Function\s*\(|new_\(Function/);expect(()=>adaptKtx(source+'modified')).toThrow('Versión KTX no revisada');
 const context=vm.createContext({module:{exports:{}},exports:{},require:createRequire(import.meta.url),__dirname:root,__filename:path.join(root,'libktx.js'),process:{versions:process.versions,argv:[],on:()=>{},exit:(code:number)=>{throw Error('KTX exit '+code);}},console,setTimeout,clearTimeout,Buffer,performance},{codeGeneration:{strings:false,wasm:true}});
 vm.runInContext(code,context);expect(()=>vm.runInContext('new Function("return 1")',context)).toThrow();
 const runtime=await context.module.exports({wasmBinary:new Uint8Array(fs.readFileSync(path.join(root,'libktx.wasm'))),print:()=>{},printErr:()=>{}});
 expect(typeof runtime.ktxTexture).toBe('function');expect(runtime.HEAP32.length).toBeGreaterThan(0);
 const textureBytes=new Uint8Array(72);textureBytes.set([0xab,0x4b,0x54,0x58,0x20,0x31,0x31,0xbb,0x0d,0x0a,0x1a,0x0a]);const header=new DataView(textureBytes.buffer);[0x04030201,0x1401,1,0x1908,0x8058,0x1908,1,1,0,0,1,1,0,4].forEach((n,i)=>header.setUint32(12+i*4,n,true));textureBytes.set([255,0,0,255],68);
 const texture=new runtime.ktxTexture(textureBytes);expect(texture.baseWidth).toBe(1);expect(texture.baseHeight).toBe(1);expect(texture.dataSize).toBe(4);texture.delete();

},15000);
