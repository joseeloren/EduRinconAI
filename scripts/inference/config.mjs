import fs from 'node:fs';
import path from 'node:path';
export function inferenceSpecs(root){
 const runtime=path.join(root,'.local-inference');
 const manifest=JSON.parse(fs.readFileSync(path.join(runtime,'manifest.json'),'utf8').replace(/^\uFEFF/,''));
 function localFile(name){const p=path.resolve(runtime,name);if(!p.startsWith(runtime+path.sep)||!fs.existsSync(p))throw Error('Archivo local de inferencia no disponible.');return p;}
 const binary=localFile(manifest.binary),keyFile=localFile('api-key');
 function chat(name,port,model,legacy=false){
  const context=model.context??(legacy?8192:8192),layers=model.gpuLayers??(legacy?0:99);
  if(!Number.isInteger(context)||context<512||context>32768||!Number.isInteger(layers)||layers<0||layers>999||typeof model.modelId!=='string'||!model.modelId)throw Error('Configuración local de modelo inválida.');
  const args=['-m',localFile(model.file),'--alias',model.modelId,'--host','127.0.0.1','--port',String(port),'-ngl',String(layers),'-c',String(context),'-np','1','-t',legacy?'2':'6','-b','256','-ub','128','-fa','off','--no-ui'];
  if(model.noMmap)args.push('--load-mode','none');
  if(model.noThinking)args.push('--jinja','--reasoning-budget','0','--chat-template-kwargs','{"enable_thinking":false}');
  return {name,port,args};
 }
 const specs=[chat('chat',8081,manifest.chat),{name:'embeddings',port:8082,args:['-m',localFile(manifest.embedding.file),'--alias',manifest.embedding.modelId,'--host','127.0.0.1','--port','8082','-ngl','0','-c','2048','-np','1','-t','4','-b','2048','-ub','2048','--embeddings','--pooling','mean','-fa','off','--no-ui']}];
 if(manifest.legacyChat)specs.push(chat('historical-chat',8083,manifest.legacyChat,true));
 return specs.map(spec=>({...spec,binary,args:[...spec.args,'--api-key-file',keyFile]}));
}
