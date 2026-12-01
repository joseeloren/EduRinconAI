import fs from 'node:fs/promises';
import path from 'node:path';
export const studioCsp="default-src 'self' blob: data:; connect-src 'self' blob:; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; worker-src 'self' blob:; frame-ancestors 'self'; form-action 'none'; base-uri 'self'; object-src 'none'";
export async function studioFile(parts:string[],root=path.resolve('public/character-studio')){
 if(!parts.length||parts.some(p=>!p||p==='.'||p==='..'||/[\\\x00-\x1f:]/.test(p)))return null;
 const filename=path.resolve(root,...parts);if(!filename.startsWith(root+path.sep))return null;
 try{const real=await fs.realpath(filename);if(!real.startsWith(await fs.realpath(root)+path.sep))return null;const stat=await fs.stat(real);return stat.isFile()?{filename:real,size:stat.size}:null;}catch{return null;}
}
