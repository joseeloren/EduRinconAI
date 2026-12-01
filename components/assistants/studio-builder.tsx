'use client';
import React,{Suspense,useEffect,useRef,useState} from 'react';
import {Canvas,useFrame} from '@react-three/fiber';
import {OrbitControls} from '@react-three/drei';
import {GLTFLoader,type GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import {Group} from 'three';
import {initialStudioRecipe,studioModels,studioHairstyles,studioLooks,studioRecipeSchema,studioCredits,type StudioRecipe} from '@/lib/avatars/studio-catalogue';
import {composeStudioAvatar,disposeStudioAvatar} from '@/lib/avatars/studio-compose';
import {createBodyMotion} from '@/lib/avatars/body-motion';
import {compactAvatar} from '@/lib/avatars/compact';
type Credits=ReturnType<typeof studioCredits>;
function Preview({model,talking}:{model:Group;talking:boolean}){
 const motion=useRef<ReturnType<typeof createBodyMotion>|null>(null);
 useEffect(()=>{motion.current=createBodyMotion(model);return()=>{motion.current?.restore();};},[model]);
 useFrame(({clock})=>motion.current?.apply(clock.elapsedTime,talking?1:0,true));
 return <primitive object={model} position={[0,-.85,0]}/>;
}
class PreviewBoundary extends React.Component<{children:React.ReactNode},{failed:boolean}>{state={failed:false};static getDerivedStateFromError(){return {failed:true};}render(){return this.state.failed?<p role="alert">No se pudo iniciar la previsualización 3D. Prueba un navegador con WebGL.</p>:this.props.children;}}
export default function StudioBuilder({onExport,scope}:{onExport:(file:File,credits:Credits)=>Promise<void>;scope:string}){
 const [recipe,setRecipe]=useState(()=>initialStudioRecipe()),[model,setModel]=useState<Group|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[name,setName]=useState('Mi avatar'),[talking,setTalking]=useState(false),[portrait,setPortrait]=useState(false);
 const cache=useRef(new Map<string,GLTF>()),current=useRef<Group|null>(null),mounted=useRef(true),generation=useRef(0);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;generation.current++;if(current.current)disposeStudioAvatar(current.current);cache.current.forEach(value=>disposeStudioAvatar(value.scene));cache.current.clear();};},[]);
 useEffect(()=>{
  let cancelled=false;const controller=new AbortController(),turn=++generation.current;setBusy(true);setError('');
  (async()=>{
   for(const id of new Set([recipe.head,recipe.body,recipe.legs,recipe.feet,...(recipe.hairstyle&&recipe.hairstyle!=='none'?[recipe.hairstyle]:[])])){
    if(cache.current.has(id))continue;const entry=studioModels.find(item=>item.id===id)!;
    const response=await fetch('/character-studio/mentoria/'+entry.file,{signal:controller.signal,cache:'no-store'});if(!response.ok)throw Error('No se pudo cargar el catálogo. Comprueba tu sesión y vuelve a intentarlo.');
    const bytes=await response.arrayBuffer();if(bytes.byteLength>10*1024*1024)throw Error('Modelo demasiado grande.');const gltf=await new GLTFLoader().parseAsync(bytes,'');
    if(cancelled){disposeStudioAvatar(gltf.scene);return;}cache.current.set(id,gltf);
   }
   if(cancelled)return;const next=composeStudioAvatar(cache.current,recipe);const old=current.current;current.current=next;setModel(next);if(old)disposeStudioAvatar(old);
  })().catch(reason=>{if(!cancelled)setError(reason instanceof Error?reason.message:'No se pudo preparar el avatar.');}).finally(()=>{if(!cancelled&&generation.current===turn)setBusy(false);});
  return()=>{cancelled=true;controller.abort();};
 },[recipe]);
 const change=(part:Partial<StudioRecipe>)=>setRecipe(previous=>({...previous,...part}));
 const credits=studioCredits(recipe);
 const save=async()=>{
  if(!current.current||busy)return;setBusy(true);setError('');const turn=++generation.current;
  try{const exported=composeStudioAvatar(cache.current,recipe);let bytes;try{bytes=await new GLTFExporter().parseAsync(exported,{binary:true,onlyVisible:true});}finally{disposeStudioAvatar(exported);}if(!(bytes instanceof ArrayBuffer))throw Error('Exportación no válida.');const compact=compactAvatar(new Uint8Array(bytes));if(compact.byteLength>10*1024*1024)throw Error('El avatar supera los 10 MiB.');if(mounted.current&&generation.current===turn)await onExport(new File([new Uint8Array(compact)],name.trim().replace(/[^\p{L}\p{N} _-]/gu,'').slice(0,80)+'.glb',{type:'model/gltf-binary'}),credits);
  }catch(reason){if(mounted.current)setError(reason instanceof Error?reason.message:'No se pudo exportar.');}finally{if(mounted.current)setBusy(false);}
 };
 const draftKey='mentoria.studio.'+scope;
 return <div className="grid min-h-0 flex-1 gap-4 overflow-auto lg:overflow-hidden lg:grid-cols-[22rem_1fr] lg:grid-rows-[minmax(0,1fr)]">
  <div className="min-h-0 space-y-4 overflow-y-auto p-2">
   <label className="block text-sm">Nombre del avatar<input className="mt-1 w-full rounded border bg-background p-2" value={name} maxLength={80} onChange={event=>setName(event.target.value)}/></label>
   <label className="block text-sm">Cuerpo<select className="mt-1 w-full rounded border bg-background p-2" value={recipe.family} onChange={event=>setRecipe(initialStudioRecipe(event.target.value as StudioRecipe['family']))}><option value="male">Masculino</option><option value="female">Femenino</option></select></label>
   <label className="block text-sm">Forma del rostro<select className="mt-1 w-full rounded border bg-background p-2" value={recipe.face} onChange={event=>change({face:event.target.value as StudioRecipe['face']})}><option value="original">Original</option><option value="slim">Estrecho</option><option value="wide">Ancho</option></select></label>
   <label className="block text-sm">Peinado independiente<select className="mt-1 w-full rounded border bg-background p-2" value={recipe.hairstyle??'original'} onChange={event=>change({hairstyle:event.target.value==='original'?undefined:event.target.value})}><option value="original">Conservar el de la pieza original</option><option value="none">Sin pelo</option>{studioHairstyles.filter(entry=>entry.family===recipe.family).map((entry,index)=><option key={entry.id} value={entry.id}>Peinado {index+1} · {entry.label}</option>)}</select></label>
   {(['head','body','legs','feet'] as const).map((part,index)=><fieldset key={part}><legend className="mb-2 text-sm font-medium">{['Rostro base','Prenda superior','Pantalón o falda','Calzado'][index]}</legend><div className="grid grid-cols-3 gap-2">{studioModels.filter(entry=>entry.family===recipe.family).map((entry,number)=><button type="button" key={entry.id} aria-pressed={recipe[part]===entry.id} className={'rounded-lg border p-1 text-xs '+(recipe[part]===entry.id?'border-primary bg-primary/10':'')} onClick={()=>change({[part]:entry.id})}><img src={'/character-studio/mentoria/'+entry.poster} alt="" className="h-16 w-full object-contain"/>{entry.label} · {number+1}</button>)}</div></fieldset>)}
   <fieldset><legend className="text-sm font-medium">Paletas de ropa moderna</legend><div className="mt-2 grid grid-cols-2 gap-2">{studioLooks.map(({label,...colors})=><button type="button" key={label} className="rounded border p-2 text-left text-xs" onClick={()=>change({...colors,finish:'soft'})}><span className="mb-1 flex gap-1" aria-hidden="true">{Object.values(colors).map((color,index)=><span key={index} className="h-4 w-4 rounded-full border" style={{background:color}}/>)}</span>{label}</button>)}</div></fieldset>
   <div className="grid grid-cols-3 gap-2">{(['skin','hair','shirt','trousers','shoes'] as const).map((part,index)=><label key={part} className="text-sm">{['Piel','Pelo','Ropa superior','Pantalón o falda','Calzado'][index]}<input type="color" value={recipe[part]??'#34373c'} onChange={event=>change({[part]:event.target.value})} className="block h-9 w-full"/></label>)}</div>
   <label className="flex gap-2 text-sm"><input type="checkbox" checked={recipe.finish==='soft'} onChange={event=>change({finish:event.target.checked?'soft':'original'})}/>Acabado suave de rostro y pelo</label>
   <label className="block text-sm">Altura: {Math.round(recipe.height*100)} %<input type="range" min=".9" max="1.1" step=".01" value={recipe.height} onChange={event=>change({height:Number(event.target.value)})} className="block w-full"/></label>
   <fieldset className="space-y-2"><legend className="text-sm font-medium">Accesorios poligonales</legend>
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={recipe.glasses} onChange={event=>change({glasses:event.target.checked})}/>Gafas</label>
    {recipe.glasses&&<label className="block text-sm">Forma de gafas<select className="mt-1 w-full rounded border bg-background p-2" value={recipe.glassesStyle} onChange={event=>change({glassesStyle:event.target.value as StudioRecipe['glassesStyle']})}><option value="round">Redondas</option><option value="square">Rectangulares</option></select></label>}
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={recipe.earrings} onChange={event=>change({earrings:event.target.checked})}/>Pendientes de aro</label>
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={recipe.headphones} onChange={event=>change({headphones:event.target.checked})}/>Auriculares de diadema</label>
    <label className="block text-sm">Color de accesorios<input type="color" value={recipe.accessoryColor} onChange={event=>change({accessoryColor:event.target.value})}/></label>
   </fieldset>
   <div className="flex flex-wrap gap-2"><button type="button" className="rounded border px-3 py-2" disabled={busy} onClick={()=>{const rows=studioModels.filter(entry=>entry.family===recipe.family),hair=studioHairstyles.filter(entry=>entry.family===recipe.family),pick=()=>rows[Math.floor(Math.random()*rows.length)].id;change({head:pick(),body:pick(),legs:pick(),feet:pick(),hairstyle:hair[Math.floor(Math.random()*hair.length)].id});}}>Combinar al azar</button><button type="button" className="rounded border px-3 py-2" onClick={()=>setRecipe(initialStudioRecipe(recipe.family))}>Restablecer</button></div>
   <div className="flex flex-wrap gap-2"><button type="button" className="rounded border px-3 py-2" onClick={()=>{try{localStorage.setItem(draftKey,JSON.stringify(recipe));setError('Borrador guardado solo en este navegador.');}catch{setError('No se pudo guardar el borrador local.');}}}>Guardar borrador local</button><button type="button" className="rounded border px-3 py-2" onClick={()=>{try{setRecipe(studioRecipeSchema.parse(JSON.parse(localStorage.getItem(draftKey)||'null')));setError('');}catch{setError('No hay un borrador compatible para este usuario y centro.');}}}>Recuperar borrador</button></div>
   <details className="text-xs"><summary>Créditos de las piezas utilizadas</summary><p>{credits.license}</p>{studioModels.filter(entry=>[recipe.head,recipe.body,recipe.legs,recipe.feet,recipe.hairstyle].includes(entry.id)).map(entry=><p key={entry.id}><a href={entry.source} target="_blank" rel="noreferrer" className="underline">{entry.label} · {entry.author}</a> · <a href={entry.licenseUrl} target="_blank" rel="noreferrer" className="underline">{entry.license}</a></p>)}</details>
  </div>
  <div className="flex min-h-[28rem] flex-col gap-3 rounded-xl bg-slate-100 p-3 text-slate-900 lg:min-h-0">
   <div className="flex flex-wrap items-center gap-2 text-sm"><span>Revisar:</span><button type="button" aria-pressed={!portrait} className="rounded border bg-white px-3 py-1" onClick={()=>setPortrait(false)}>Cuerpo completo</button><button type="button" aria-pressed={portrait} className="rounded border bg-white px-3 py-1" onClick={()=>setPortrait(true)}>Rostro y peinado</button><span>Gira o amplía con ratón o gestos.</span></div>
   <div className="min-h-[14rem] flex-1 overflow-hidden rounded-xl bg-gradient-to-b from-slate-200 to-white lg:min-h-0"><PreviewBoundary><Canvas key={portrait?'portrait':'body'} camera={{position:portrait?[0,.68,1.15]:[0,.15,3],fov:portrait?32:40}} dpr={[1,1.5]}><hemisphereLight args={['#e9f2ff','#75695d',1.6]}/><directionalLight position={[3,4,4]} intensity={2.2}/><directionalLight position={[-3,2,-2]} intensity={1.4}/><Suspense fallback={null}>{model&&<Preview model={model} talking={talking}/>}</Suspense><OrbitControls target={portrait?[0,.65,0]:[0,0,0]} minDistance={portrait?.55:1.5} maxDistance={5}/></Canvas></PreviewBoundary></div>
   <label className="flex gap-2 text-sm"><input type="checkbox" checked={talking} onChange={event=>setTalking(event.target.checked)}/>Probar gestos al hablar (sin audio)</label>
   <p role="status" className="text-sm">{busy?'Preparando avatar…':error||'Vista previa lista. La voz del asistente se configura al crear o editar su ficha.'}</p>
   <button type="button" className="rounded bg-blue-600 px-4 py-3 font-medium text-white disabled:opacity-50" disabled={busy||!model||!name.trim()} onClick={save}>Crear y usar este avatar</button>
   <p className="text-xs">{studioModels.length} personajes poligonales, {studioHairstyles.length} peinados independientes y ocho paletas. Combina ropa de aventura, campo, verano, fantasía y ciencia ficción dentro de cada familia. Los cascos, coronas y capuchas integrados pertenecen a su rostro base: revisa sus cruces con pelo, gafas y auriculares. Los accesorios siguen la cabeza al animar. Se exporta una copia privada y se conservan los originales.</p>
  </div>
 </div>;
}
